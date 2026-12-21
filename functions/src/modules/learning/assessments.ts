import { academicMatch, accessFor } from "./access";
import { educationalReward } from "./educational-reward";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { notFound, permissionDenied } from "../../utils/errors";
import {deliverableAssessments,resolveQuestions,gradingRules,attemptRules} from "./assessment-editor";
export {createAssessment,publishAssessment,archiveAssessment,listAdminAssessments,manageAssessment} from "./assessment-editor";
import { isSyntheticEmulatorEnvironment } from "../../config/env";
import { isActiveCloudStagingAccess } from "../accounts/state-machine";
import { db } from "../accounts/provisioning";
import {
  auditInTx,
  failedPrecondition,
  isSuperAdmin,
  isoOf,
  loadCmsCaller,
} from "../cms/shared";
import {
  languageAllowed,
  loadEligibleCurricula,
  resolveLearner,
  type ResolvedLearner,
} from "./learning";
import { gradeObjectiveAnswer, isSubjectiveType, type AssessmentAnswer } from "./grading";
import { awardEvent, loadGamificationSummary } from "./gamification";
import {
  BADGE_DEFINITIONS,
  COIN_RULES,
  LEVELS,
  levelForXp,
  QUIZ_DAILY_XP_CAP,
  REWARD_CATALOGUE,
  XP_RULES,
  evaluateBadges,
  learningDayKey,
} from "./gamification-config";

/**
 * Assessments + gamification callables (Phase 7). Assessment definitions
 * reference PUBLISHED question revisions (stable IDs); attempts snapshot
 * sanitized questions server-side; grading reads `questionKeys` only on
 * the server. Answer keys/explanations are exposed after submission only
 * when the assessment's resultsMode allows it. Rewards flow through the
 * deterministic gamification ledger (see gamification.ts).
 */

type Doc = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const num0 = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

const learnerIdField = { learnerId: z.string().trim().min(1).max(200).optional() };

async function loadAssessmentDoc(assessmentId: string) {
  const ref = db().doc(`assessments/${assessmentId}`);
  const snap = await ref.get();
  if (!snap.exists) throw notFound("Assessment");
  return { ref, data: snap.data() as Doc,version:snap.updateTime! };
}

function sanitizeQuestion(revision: Doc, marks: number): Record<string, unknown> {
  return {
    contentId: str(revision.contentId) ?? "",
    revisionId: str(revision.id) ?? "",
    questionType: str(revision.questionType) ?? "",
    statementEn: str(revision.statementEn) ?? "",
    statementHi: str(revision.statementHi),
    options: Array.isArray(revision.options) ? revision.options.map(o=>({id:o.id,labelEn:o.labelEn,labelHi:o.labelHi??null})) : [],
    topicId: str(revision.topicId),
    subjectId: str(revision.subjectId),
    chapterId: str(revision.chapterId),
    language: str(revision.language),
    marks,
  };
}

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Student assessment delivery + attempts
// ---------------------------------------------------------------------------

interface AttemptQuestion {
  contentId: string;
  revisionId: string;
  questionType: string;
  statementEn: string;
  statementHi: string | null;
  options: unknown[];
  topicId: string | null;
  subjectId: string | null;
  chapterId: string | null;
  language: string | null;
  marks: number;
}

export async function loadEligibleAssessment(
  learner: ResolvedLearner,
  assessmentId: string,
) {
  const loaded = await loadAssessmentDoc(assessmentId);
  if (loaded.data.hold || str(loaded.data.status) !== "published") throw notFound("Assessment");
  const { curricula } = await loadEligibleCurricula(learner);
  const curriculum = curricula.find((c) => c.id === str(loaded.data.curriculumId));
  if (!curriculum) throw permissionDenied("This assessment is not available for you.");
  const subjectId = str(loaded.data.subjectId);
  if (!academicMatch(learner, curriculum.subjectIds, subjectId, loaded.data.streamId)) {
    throw permissionDenied("This assessment is not available for you.");
  }
  const lang = str(loaded.data.language);
  // Null assessment language means "all languages" (unlike resources, which always carry one).
  if (lang !== null && !languageAllowed(learner, lang)) throw notFound("Assessment");
  await accessFor(learner).requireAccess({
    contentId: assessmentId, assessment: true, curriculumId: curriculum.id,
    accessPolicy: loaded.data.accessPolicy, bonusOnly: loaded.data.bonusOnly === true,
  });
  return loaded;
}

function attemptSummary(data: Doc, id: string) {
  return {
    attemptId: id,
    assessmentId: str(data.assessmentId),
    assessmentRevisionId:data.assessmentRevisionId??String(data.assessmentId)+"-r1",
    status: str(data.status),
    startedAt: isoOf(data.startedAt),
    expiresAtMs: num(data.expiresAtMs),
    submittedAt: isoOf(data.submittedAt),
    lateSubmission: data.lateSubmission === true,
    questionCount: Array.isArray(data.questions) ? data.questions.length : 0,
  };
}

export const listAvailableAssessments = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(
    z.object({ ...learnerIdField, topicId: z.string().trim().max(200).optional(), curriculumId: z.string().trim().max(200).optional() }).strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, input.learnerId);
  const { curricula } = await loadEligibleCurricula(learner);
  const scopes = new Map(curricula.map((c) => [c.id, c]));
  const snap = await db().collection("assessments").where("status", "==", "published").limit(200).get();
  const access = accessFor(learner);
  const eligible = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Doc }))
    .filter(({data}) => {
      const curriculum = scopes.get(str(data.curriculumId) ?? "");
      return curriculum && academicMatch(learner, curriculum.subjectIds, data.subjectId, data.streamId);
    })
    .filter((a) => !input.topicId || str(a.data.topicId) === input.topicId)
    .filter((a) => !input.curriculumId || str(a.data.curriculumId) === input.curriculumId)
    .filter((a) => str(a.data.language) === null || languageAllowed(learner, str(a.data.language)))
    .sort((x, y) => String(y.data.titleEn ?? "").localeCompare(String(x.data.titleEn ?? "")));
  const available=await deliverableAssessments(eligible);
  const items=eligible.filter(a=>available.has(a.id))
    .map(async (a) => ({
      locked: !(await access.allows({
        contentId: a.id, assessment: true, curriculumId: String(a.data.curriculumId),
        accessPolicy: a.data.accessPolicy, bonusOnly: a.data.bonusOnly === true,
      })),
      id: a.id,
      titleEn: a.data.titleEn,
      titleHi: a.data.titleHi ?? null,
      kind: a.data.kind,
      subjectId: a.data.subjectId,
      curriculumId: a.data.curriculumId,
      chapterId: a.data.chapterId ?? null,
      topicId: a.data.topicId ?? null,
      questionCount: Array.isArray(a.data.questions) ? a.data.questions.length : 0,
      maxMarks: a.data.maxMarks ?? null,
      timeLimitSec: a.data.timeLimitSec ?? null,
      passPercent: a.data.passPercent ?? 60,
      resultsMode: a.data.resultsMode ?? "full",
      bonusOnly: a.data.bonusOnly === true,
    }));
  return { items: await Promise.all(items) };
});

export const startAssessment = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(z.object({ ...learnerIdField, assessmentId: z.string().trim().min(1).max(200) }).strict(), request.data ?? {});
  const learner = await resolveLearner(request, input.learnerId);
  const { data,version } = await loadEligibleAssessment(learner, input.assessmentId);

  const existingSnap = await db()
    .collection("assessmentAttempts")
    .where("profileId", "==", learner.profileId)
    .where("assessmentId", "==", input.assessmentId)
    .limit(50)
    .get();
  const attempts = existingSnap.docs.map((d) => ({ id: d.id, data: d.data() as Doc }));
  const inProgress = attempts.find((a) => str(a.data.status) === "in_progress");
  if (inProgress) {
    return { attemptId: inProgress.id,assessmentRevisionId:inProgress.data.assessmentRevisionId??input.assessmentId+"-r1", resumed: true, questions: inProgress.data.questions, expiresAtMs: inProgress.data.expiresAtMs ?? null };
  }
  const maxAttempts = num(data.maxAttempts);
  const submittedCount = attempts.filter((a) => str(a.data.status) !== "in_progress").length;
  if (maxAttempts !== null && submittedCount >= maxAttempts) {
    throw failedPrecondition("You have used all attempts for this assessment.");
  }

  const refs = (Array.isArray(data.questions) ? data.questions : []) as { contentId: string; revisionId: string; marks: number }[];
  const timeLimitSec = num(data.timeLimitSec);
  const ref = db().collection("assessmentAttempts").doc();
  const now = FieldValue.serverTimestamp();
  const expiresAtMs = timeLimitSec ? Date.now() + timeLimitSec * 1000 : null;
  const questions=await db().runTransaction(async (tx) => {
    const current=await tx.get(db().doc("assessments/"+input.assessmentId));
    if(!current.updateTime?.isEqual(version))throw failedPrecondition("Revision changed. Refresh before starting.");
    const resolved=await resolveQuestions(tx,refs,data);
    const questions=shuffle(resolved.map(r=>({...sanitizeQuestion(r.revision,r.marks),revisionId:r.revisionId})));
    tx.set(ref, {
      assessmentId: input.assessmentId,
      assessmentRevisionId:data.revisionId??input.assessmentId+"-r1",
      gradingRules:gradingRules(data),
      academicScope:{curriculumId:data.curriculumId,subjectId:data.subjectId??null,chapterId:data.chapterId??null,topicId:data.topicId??null,streamId:data.streamId??null},
      profileId: learner.profileId,
      uid: learner.uid,
      status: "in_progress",
      questions,
      answers: {},
      markedForReview: [],
      manualMarks: {},
      grading: null,
      startedAt: now,
      expiresAtMs,
      submittedAt: null,
      lateSubmission: false,
      schemaVersion: 1,
    });
    await auditInTx(tx, learner.uid, "assessment_started", learner.profileId, `assessment:${input.assessmentId}`);
    return questions;
  });
  return { attemptId: ref.id,assessmentRevisionId:data.revisionId??input.assessmentId+"-r1", resumed: false, questions, expiresAtMs };
});

export async function loadOwnAttempt(
  learner: ResolvedLearner,
  attemptId: string,
): Promise<{ ref: FirebaseFirestore.DocumentReference; data: Doc }> {
  const ref = db().doc(`assessmentAttempts/${attemptId}`);
  const snap = await ref.get();
  if (!snap.exists) throw notFound("Attempt");
  const data = snap.data() as Doc;
  if (str(data.profileId) !== learner.profileId) throw permissionDenied("This attempt belongs to another learner.");
  await loadEligibleAssessment(learner, String(data.assessmentId));
  return { ref, data };
}

export const getAssessmentAttempt = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(z.object({ ...learnerIdField, attemptId: z.string().trim().min(1).max(300) }).strict(), request.data ?? {});
  const learner = await resolveLearner(request, input.learnerId);
  const { data } = await loadOwnAttempt(learner, input.attemptId);
  return {
    ...attemptSummary(data, input.attemptId),
    questions: data.questions ?? [],
    answers: data.answers ?? {},
    markedForReview: data.markedForReview ?? [],
    timeLimitSec: null,
  };
});

const answerValueSchema = z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.array(z.string().max(100)).max(20)]);

export const saveAssessmentAnswers = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(
    z.object({
      ...learnerIdField,
      attemptId: z.string().trim().min(1).max(300),
      answers: z.record(z.string().max(300), answerValueSchema),
      markedForReview: z.array(z.string().max(300)).max(100).optional(),
    }).strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, input.learnerId);
  const { ref, data } = await loadOwnAttempt(learner, input.attemptId);
  if (str(data.status) !== "in_progress") throw failedPrecondition("This attempt is no longer in progress.");
  const expiresAtMs = num(data.expiresAtMs);
  if (expiresAtMs !== null && Date.now() > expiresAtMs) {
    throw failedPrecondition("The time for this assessment has expired. Submit to finish with your saved answers.");
  }
  const questions = (data.questions ?? []) as AttemptQuestion[];
  const ids = new Set(questions.map((q) => q.contentId));
  if (Object.keys(input.answers).some((id) => !ids.has(id)) ||
      input.markedForReview?.some((id) => !ids.has(id))) {
    throw new HttpsError("invalid-argument", "Answers include unknown questions.");
  }
  await db().runTransaction(async (tx) => {
    const current = await tx.get(ref);
    const currentData = current.data() as Doc;
    if (str(currentData.status) !== "in_progress") throw failedPrecondition("This attempt is no longer in progress.");
    if (expiresAtMs !== null && Date.now() > expiresAtMs) {
      throw failedPrecondition("This assessment has expired.");
    }
    tx.update(ref, {
      answers: { ...((currentData.answers as Doc) ?? {}), ...input.answers },
      ...(input.markedForReview ? { markedForReview: [...new Set(input.markedForReview)] } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return { saved: true };
});

interface GradedQuestion {
  contentId: string;
  revisionId: string;
  topicId: string | null;
  status: "correct" | "incorrect" | "unanswered" | "pending_manual";
  marksAwarded: number | null;
  maxMarks: number;
  correctAnswer?: unknown;
  explanationEn?: string | null;
  explanationHi?: string | null;
}

// Report-safe projection. Keep keys, marks, responses and explanation text inside grading.
function reportingOutcomes(grading: {pendingManual:boolean; perQuestion: GradedQuestion[]}) {
  return grading.pendingManual ? [] : grading.perQuestion.map(({status,topicId}) => ({status,topicId}));
}
function computeGrading(args: {
  questions: readonly AttemptQuestion[];
  answers: Record<string, AssessmentAnswer>;
  keysByRevision: ReadonlyMap<string, Doc>;
  explanationsByRevision: ReadonlyMap<string, Doc>;
  negativePerWrong: number;
  passPercent: number;
  manualMarks: Record<string, number>;
}): { perQuestion: GradedQuestion[]; scoreAwarded: number; maxMarks: number; objectiveMax: number; percent: number | null; passed: boolean | null; pendingManual: boolean } {
  const perQuestion: GradedQuestion[] = args.questions.map((q) => {
    const key = args.keysByRevision.get(q.revisionId) ?? {};
    const expl = args.explanationsByRevision.get(q.revisionId) ?? {};
    const answer = args.answers[q.contentId] as AssessmentAnswer;
    const manual = args.manualMarks[q.contentId];
    if (isSubjectiveType(q.questionType)) {
      if (typeof manual === "number") {
        return {
          contentId: q.contentId,
          revisionId: q.revisionId,
          topicId: q.topicId,
          status: manual >= q.marks ? "correct" : "incorrect",
          marksAwarded: manual,
          maxMarks: q.marks,
          correctAnswer: str(key.modelAnswer ?? expl.modelAnswer) ?? undefined,
          explanationEn: str(expl.explanationEn),
          explanationHi: str(expl.explanationHi),
        };
      }
      return { contentId: q.contentId, revisionId: q.revisionId, topicId: q.topicId, status: "pending_manual", marksAwarded: null, maxMarks: q.marks };
    }
    const grade = gradeObjectiveAnswer(q.questionType, key as never, answer);
    const status = grade.kind === "pending_manual" ? "pending_manual" : grade.kind;
    const awarded = status === "correct" ? q.marks : status === "incorrect" ? -args.negativePerWrong : 0;
    return {
      contentId: q.contentId,
      revisionId: q.revisionId,
      topicId: q.topicId,
      status: status as GradedQuestion["status"],
      marksAwarded: awarded,
      maxMarks: q.marks,
      correctAnswer: q.questionType === "numerical"
        ? key.acceptedNumeric
        : q.questionType === "true_false"
          ? key.correctBoolean
          : q.questionType === "fill_blank"
            ? key.acceptedAnswers
            : key.correctOptionIds,
      explanationEn: str(expl.explanationEn),
      explanationHi: str(expl.explanationHi),
    };
  });
  const pendingManual = perQuestion.some((q) => q.status === "pending_manual");
  const subjectiveIds = new Set(args.questions.filter((q) => isSubjectiveType(q.questionType)).map((q) => q.contentId));
  const objectiveMax = perQuestion.filter((q) => !subjectiveIds.has(q.contentId)).reduce((s, q) => s + q.maxMarks, 0);
  const maxMarks = perQuestion.reduce((s, q) => s + q.maxMarks, 0);
  const objectiveScore = perQuestion
    .filter((q) => !subjectiveIds.has(q.contentId))
    .reduce((s, q) => s + (q.marksAwarded ?? 0), 0);
  const totalScore = Math.max(0, perQuestion.reduce((s, q) => s + (q.marksAwarded ?? 0), 0));
  const percent = pendingManual
    ? objectiveMax > 0
      ? Math.round((Math.max(0, objectiveScore) / objectiveMax) * 100)
      : null
    : maxMarks > 0
      ? Math.round((totalScore / maxMarks) * 100)
      : null;
  const passed = pendingManual ? null : percent !== null ? percent >= args.passPercent : null;
  return { perQuestion, scoreAwarded: pendingManual ? Math.max(0, objectiveScore) : totalScore, maxMarks, objectiveMax, percent, passed, pendingManual };
}

async function awardAssessmentRewards(
  learner: ResolvedLearner,
  attemptId: string,
  assessment: Doc,
  grading: ReturnType<typeof computeGrading>,
): Promise<void> {
  const scope = { boardId: learner.boardId, grade: learner.grade, streamId: learner.streamId };
  await awardEvent({
    profileId: learner.profileId,
    uid: learner.uid,
    eventKey: `quiz-submit:${attemptId}`,
    xp: 0,
    coins: 0,
    reason: "assessment_submitted",
    relatedId: attemptId,
    qualifying: true,
    counterIncrements: { quizzesSubmitted: 1 },
    ...scope,
  }).catch(() => undefined);

  // Correct-answer XP subject to the daily quiz cap (coins follow XP award).
  const daySnap = await db().doc(`learnerDays/${learner.profileId}_${learningDayKey()}`).get();
  let remainingQuizXp = Math.max(0, QUIZ_DAILY_XP_CAP - (typeof daySnap.data()?.quizXp === "number" ? (daySnap.data()!.quizXp as number) : 0));
  for (const q of grading.perQuestion) {
    if (q.status !== "correct") continue;
    const xpAward = Math.max(0, Math.min(XP_RULES.correctAnswer, remainingQuizXp));
    remainingQuizXp -= xpAward;
    await awardEvent({
      profileId: learner.profileId,
      uid: learner.uid,
      eventKey: `quiz-correct:${q.contentId}`,
      xp: xpAward,
      coins: xpAward > 0 ? COIN_RULES.correctAnswer : 0,
      reason: "quiz_correct_answer",
      relatedId: q.contentId,
      qualifying: true,
      dayXpEligible: xpAward > 0,
      quizXp: xpAward,
      counterIncrements: { correctAnswers: 1 },
      ...scope,
    }).catch(() => undefined);
  }

  if (!grading.pendingManual && grading.passed === true && grading.percent === 100) {
    await awardEvent({
      profileId: learner.profileId,
      uid: learner.uid,
      eventKey: `perfect:${str(assessment.id ?? "") || grading.perQuestion[0]?.contentId || attemptId}`,
      xp: XP_RULES.perfectScore,
      coins: COIN_RULES.perfectScore,
      reason: "perfect_score",
      relatedId: str(assessment.id ?? attemptId),
      qualifying: true,
      dayXpEligible: true,
      counterIncrements: { perfectScores: 1 },
      ...scope,
    }).catch(() => undefined);
  }
}

export const submitAssessment = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const receivedAtMs = Date.now();
  const input = parseInput(
    z
      .object({
        ...learnerIdField,
        attemptId: z.string().trim().min(1).max(300),
        answers: z.record(z.string().max(300), answerValueSchema).optional(),
      })
      .strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, input.learnerId);
  const { ref, data } = await loadOwnAttempt(learner, input.attemptId);
  const assessmentLoaded = await loadAssessmentDoc(str(data.assessmentId) ?? "");
  const assessment = attemptRules(data,assessmentLoaded.data);

  const questions = (data.questions ?? []) as AttemptQuestion[];
  const keysByRevision = new Map<string, Doc>();
  const explanationsByRevision = new Map<string, Doc>();
  for (const q of questions) {
    const [keySnap, revSnap] = await Promise.all([
      db().doc(`questionKeys/${q.revisionId}`).get(),
      db().doc(`contentRevisions/${q.revisionId}`).get(),
    ]);
    keysByRevision.set(q.revisionId, keySnap.exists ? (keySnap.data() as Doc) : {});
    explanationsByRevision.set(q.revisionId, revSnap.exists ? (revSnap.data() as Doc) : {});
  }
  const ids = new Set(questions.map((q) => q.contentId));
  if (Object.keys(input.answers ?? {}).some((id) => !ids.has(id))) {
    throw new HttpsError("invalid-argument", "Answers include unknown questions.");
  }
  const outcome = await db().runTransaction(async (tx) => {
    const current = await tx.get(ref);
    const saved = current.data();
    if (!saved || saved.profileId !== learner.profileId) throw notFound("Attempt");
    if (saved.status !== "in_progress") {
      if (!saved.grading) throw failedPrecondition("Attempt is closed.");
      return {
        fresh: false,
        grading: saved.grading as ReturnType<typeof computeGrading>,
        status: String(saved.status),
        lateSubmission: saved.lateSubmission === true,
      };
    }
    // Grade the latest committed autosave. The server receipt time determines
    // whether the final request can contribute any new answers.
    const expiresAtMs = num(saved.expiresAtMs);
    const lateSubmission = expiresAtMs !== null && receivedAtMs > expiresAtMs;
    const answers = {
      ...((saved.answers as Record<string, AssessmentAnswer>) ?? {}),
      ...(lateSubmission ? {} : input.answers),
    };
    const grading = computeGrading({
      questions,
      answers,
      keysByRevision,
      explanationsByRevision,
      negativePerWrong: num(assessment.negativePerWrong) ?? 0,
      passPercent: num(assessment.passPercent) ?? 60,
      manualMarks: {},
    });
    const status = grading.pendingManual ? "pending_manual" : "submitted";
    tx.update(ref, {
      status,
      answers,
      grading,
      reportingOutcomes: reportingOutcomes(grading),
      lateSubmission,
      submittedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(
      tx,
      learner.uid,
      "assessment_submitted",
      learner.profileId,
      `attempt:${input.attemptId}`,
    );
    return { fresh: true, grading, status, lateSubmission };
  });
  if (outcome.fresh) {
    await awardAssessmentRewards(
      learner,
      input.attemptId,
      { ...assessment, id: str(data.assessmentId) },
      outcome.grading,
    );
  }
  return {
    status: outcome.status,
    grading: publicGrading(outcome.grading, str(assessment.resultsMode) ?? "score_only"),
    lateSubmission: outcome.lateSubmission,
  };
});

function publicGrading(
  grading: ReturnType<typeof computeGrading>,
  resultsMode: string,
) {
  const full = resultsMode === "full";
  return {
    scoreAwarded: grading.scoreAwarded,
    maxMarks: grading.maxMarks,
    objectiveMax: grading.objectiveMax,
    percent: grading.percent,
    passed: grading.passed,
    pendingManual: grading.pendingManual,
    perQuestion: grading.perQuestion.map((q) => ({
      contentId: q.contentId,
      revisionId: q.revisionId,
      topicId: q.topicId,
      status: q.status,
      marksAwarded: q.marksAwarded,
      maxMarks: q.maxMarks,
      ...(full
        ? {
            correctAnswer: q.correctAnswer ?? null,
            explanationEn: q.explanationEn ?? null,
            explanationHi: q.explanationHi ?? null,
          }
        : {}),
    })),
  };
}

export const getAssessmentResult = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(z.object({ ...learnerIdField, attemptId: z.string().trim().min(1).max(300) }).strict(), request.data ?? {});
  const learner = await resolveLearner(request, input.learnerId);
  const { data } = await loadOwnAttempt(learner, input.attemptId);
  if (!data.grading) throw failedPrecondition("This attempt has not been submitted yet.");
  const assessment = attemptRules(data,(await loadAssessmentDoc(str(data.assessmentId) ?? "")).data);
  const grading = data.grading as ReturnType<typeof computeGrading>;
  return {
    attemptId: input.attemptId,
    assessmentId: str(data.assessmentId),
    assessmentRevisionId:data.assessmentRevisionId??String(data.assessmentId)+"-r1",
    status: str(data.status),
    submittedAt: isoOf(data.submittedAt),
    lateSubmission: data.lateSubmission === true,
    resultsMode: str(assessment?.resultsMode) ?? "score_only",
    grading: publicGrading(grading, str(assessment?.resultsMode) ?? "score_only"),
  };
});

export const gradeSubjectiveAnswer = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (caller.role !== "reviewer" && !isSuperAdmin(caller)) {
    throw permissionDenied("Only reviewers (or a super-admin) may grade subjective answers.");
  }
  const input = parseInput(
    z.object({
      attemptId: z.string().trim().min(1).max(300),
      contentId: z.string().trim().min(1).max(300),
      marksAwarded: z.number().min(0).max(100),
      comment: z.string().trim().max(1000).optional(),
    }).strict(),
    request.data ?? {},
  );
  const ref = db().doc(`assessmentAttempts/${input.attemptId}`);
  const snap = await ref.get();
  if (!snap.exists) throw notFound("Attempt");
  const data = snap.data() as Doc;
  if (str(data.status) !== "pending_manual") throw failedPrecondition("This attempt is not awaiting manual grading.");
  const questions = (data.questions ?? []) as AttemptQuestion[];
  const question = questions.find((q) => q.contentId === input.contentId);
  if (!question || !isSubjectiveType(question.questionType)) throw failedPrecondition("That question is not a subjective item on this attempt.");
  if (input.marksAwarded > question.marks) throw new HttpsError("invalid-argument", "Marks awarded exceed the question maximum.");

  const keysByRevision = new Map<string, Doc>();
  const explanationsByRevision = new Map<string, Doc>();
  for (const q of questions) {
    const [keySnap, revSnap] = await Promise.all([
      db().doc(`questionKeys/${q.revisionId}`).get(),
      db().doc(`contentRevisions/${q.revisionId}`).get(),
    ]);
    keysByRevision.set(q.revisionId, keySnap.exists ? (keySnap.data() as Doc) : {});
    explanationsByRevision.set(q.revisionId, revSnap.exists ? (revSnap.data() as Doc) : {});
  }
  const assessment = attemptRules(data,(await loadAssessmentDoc(str(data.assessmentId) ?? "")).data);
  const manualMarks = { ...((data.manualMarks as Record<string, number>) ?? {}), [input.contentId]: input.marksAwarded };
  const grading = computeGrading({
    questions,
    answers: (data.answers as Record<string, AssessmentAnswer>) ?? {},
    keysByRevision,
    explanationsByRevision,
    negativePerWrong: num(assessment.negativePerWrong) ?? 0,
    passPercent: num(assessment.passPercent) ?? 60,
    manualMarks,
  });
  await db().runTransaction(async (tx) => {
    tx.update(ref, {
      manualMarks,
      grading,
      reportingOutcomes: reportingOutcomes(grading),
      status: grading.pendingManual ? "pending_manual" : "graded",
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, "assessment_subjective_graded", String(data.profileId ?? caller.uid), `attempt:${input.attemptId}`);
  });
  return { status: grading.pendingManual ? "pending_manual" : "graded", grading: publicGrading(grading, str(assessment.resultsMode) ?? "score_only") };
});

export const listMyAttempts = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(
    z.object({ ...learnerIdField, status: z.string().trim().max(40).optional(), limit: z.number().int().min(1).max(50).optional() }).strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, input.learnerId);
  const snap = await db().collection("assessmentAttempts").where("profileId", "==", learner.profileId).limit(200).get();
  const items = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Doc }))
    .filter((a) => !input.status || str(a.data.status) === input.status)
    .sort((a, b) => String(isoOf(b.data.startedAt) ?? "").localeCompare(String(isoOf(a.data.startedAt) ?? "")))
    .slice(0, input.limit ?? 50)
    .map((a) => attemptSummary(a.data, a.id));
  return { items };
});

export const listAdminAttempts = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (caller.role !== "reviewer" && !isSuperAdmin(caller)) {
    throw permissionDenied("Only reviewers (or a super-admin) may view attempts.");
  }
  const input = parseInput(z.object({ status: z.string().trim().max(40).optional(), limit: z.number().int().min(1).max(50).optional() }).strict(), request.data ?? {});
  const snap = await db().collection("assessmentAttempts").limit(200).get();
  const items = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Doc }))
    .filter((a) => !input.status || str(a.data.status) === input.status)
    .sort((a, b) => String(isoOf(b.data.startedAt) ?? "").localeCompare(String(isoOf(a.data.startedAt) ?? "")))
    .slice(0, input.limit ?? 50)
    .map((a) => ({
      ...attemptSummary(a.data, a.id),
      profileId: str(a.data.profileId),
      grading: a.data.grading
        ? {
            scoreAwarded: (a.data.grading as Doc).scoreAwarded ?? null,
            maxMarks: (a.data.grading as Doc).maxMarks ?? null,
            percent: (a.data.grading as Doc).percent ?? null,
            passed: (a.data.grading as Doc).passed ?? null,
          }
        : null,
    }));
  return { items };
});

/** Reviewer/super-admin detail view for manual subjective grading. */
export const getAdminAttemptDetail = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (caller.role !== "reviewer" && !isSuperAdmin(caller)) {
    throw permissionDenied("Only reviewers (or a super-admin) may view attempt details.");
  }
  const input = parseInput(z.object({ attemptId: z.string().trim().min(1).max(300) }).strict(), request.data ?? {});
  const snap = await db().doc(`assessmentAttempts/${input.attemptId}`).get();
  if (!snap.exists) throw notFound("Attempt");
  const data = snap.data() as Doc;
  return {
    attemptId: input.attemptId,
    assessmentId: str(data.assessmentId),
    profileId: str(data.profileId),
    status: str(data.status),
    questions: data.questions ?? [],
    answers: data.answers ?? {},
    manualMarks: data.manualMarks ?? {},
    grading: data.grading ?? null,
    startedAt: isoOf(data.startedAt),
    submittedAt: isoOf(data.submittedAt),
  };
});

// ---------------------------------------------------------------------------
// Gamification-facing callables
// ---------------------------------------------------------------------------

export const getGamificationSummary = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(z.object({ ...learnerIdField }).strict(), request.data ?? {});
  const learner = await resolveLearner(request, input.learnerId);
  const summary = await loadGamificationSummary(learner.profileId);
  const counters = (summary.counters ?? {}) as Record<string, number>;
  const earned = new Set(((summary.earnedBadges as { badgeId: string }[]) ?? []).map((b) => b.badgeId));
  const store = db();
  const [txSnap, entSnap] = await Promise.all([
    store.collection("coinTransactions").where("profileId", "==", learner.profileId).limit(100).get(),
    store.collection("entitlements").where("profileId", "==", learner.profileId).limit(50).get(),
  ]);
  const recentCoinTransactions = txSnap.docs
    .map((d): Doc & { id: string } => ({ id: d.id, ...(d.data() as Doc) }))
    .sort((a, b) => String(isoOf(b.createdAt) ?? "").localeCompare(String(isoOf(a.createdAt) ?? "")))
    .slice(0, 20)
    .map((t) => ({
      id: t.id,
      amount: num(t.amount),
      reason: str(t.reason),
      relatedId: str(t.relatedId),
      balanceAfter: num(t.balanceAfter),
      createdAt: isoOf(t.createdAt),
    }));
  return {
    ...summary,
    badges: BADGE_DEFINITIONS.map((b) => ({ id: b.id, criteria: b.criteria, earned: earned.has(b.id) })),
    eligibleBadges: evaluateBadges({
      lessonsCompleted: counters.lessonsCompleted ?? 0,
      videosCompleted: counters.videosCompleted ?? 0,
      quizzesSubmitted: counters.quizzesSubmitted ?? 0,
      perfectScores: counters.perfectScores ?? 0,
      chaptersCompleted: counters.chaptersCompleted ?? 0,
      distinctSubjectsCompleted: num((summary as Doc).distinctSubjectsCompleted) ?? 0,
      learnerDaysCount: num(summary.learnerDaysCount) ?? 0,
      currentStreak: num(summary.currentStreak) ?? 0,
      bookmarksCreated: counters.bookmarksCreated ?? 0,
    }),
    rewards: REWARD_CATALOGUE,
    entitlements: entSnap.docs.map((d) => str(d.data().rewardId) ?? d.id),
    recentCoinTransactions,
  };
});

export const redeemReward = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(z.object({ ...learnerIdField, rewardId: z.string().trim().min(1).max(220).regex(/^[^/]+$/),version:z.number().int().positive().optional() }).strict(), request.data ?? {});
  const learner = await resolveLearner(request, input.learnerId);
  const catalogue = REWARD_CATALOGUE.find((r) => r.id === input.rewardId);

  const store = db();
  const stateRef = store.doc(`learnerState/${learner.profileId}`);
  const entitlementRef = store.doc(`entitlements/${learner.profileId}_${input.rewardId}`);
  const coinRef = store.doc(`coinTransactions/${learner.profileId}_redeem:${input.rewardId}`);
  const profileRef = store.doc(`studentProfiles/${learner.profileId}`);
  const { balanceAfter, reward } = await store.runTransaction(async (tx) => {
    const reward = catalogue ?? await educationalReward(tx, learner, input.rewardId, input.version);
    const [stateSnap, entSnap, profileSnap, debitSnap] = await Promise.all([tx.get(stateRef), tx.get(entitlementRef), tx.get(profileRef), tx.get(coinRef)]);
    if (entSnap.exists || debitSnap.exists) throw failedPrecondition("You already own this reward.");
    const balance = num0(stateSnap.exists ? (stateSnap.data() as Doc).coinBalance : 0);
    if (balance < reward.coins) throw failedPrecondition("Not enough GyaniCoins for this reward.");
    const balanceAfter = balance - reward.coins;
    const now = FieldValue.serverTimestamp();
    tx.set(entitlementRef, {
      profileId: learner.profileId,
      rewardId: reward.id,
      kind: reward.kind,
      ...("curriculumId" in reward ? { curriculumId: reward.curriculumId, offerVersion: input.version } : {}),
      coinsSpent: reward.coins,
      createdAt: now,
      schemaVersion: 1,
    });
    tx.set(stateRef, {
      profileId: learner.profileId,
      coinBalance: balanceAfter,
      coinSpentTotal: num0(stateSnap.exists ? (stateSnap.data() as Doc).coinSpentTotal : 0) + reward.coins,
      updatedAt: now,
    }, { merge: true });
    if (profileSnap.exists) tx.set(profileRef, { coinBalance: balanceAfter, updatedAt: now }, { merge: true });
    tx.set(coinRef, {
      profileId: learner.profileId,
      eventKey: `redeem:${reward.id}`,
      amount: -reward.coins,
      reason: "reward_redeem",
      relatedId: reward.id,
      balanceAfter,
      createdAt: now,
      schemaVersion: 1,
    });
    await auditInTx(tx, learner.uid, "reward_redeemed", learner.profileId, `reward:${reward.id}`);
    return { balanceAfter, reward };
  });
  return { rewardId: reward.id, coinsSpent: reward.coins, balanceAfter };
});

export const listLeaderboard = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(
    z
      .object({
        ...learnerIdField,
        boardId: z.string().trim().max(100).optional(),
        grade: z.number().int().min(1).max(12).optional(),
        streamId: z.string().trim().max(100).nullable().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      })
      .strict(),
    request.data ?? {},
  );
  const learner = await resolveLearner(request, input.learnerId);
  const { boardId, grade, streamId } = learner;
  const scope = { boardId, grade, streamId };
  if (
    (input.boardId !== undefined && input.boardId !== boardId) ||
    (input.grade !== undefined && input.grade !== grade) ||
    (input.streamId !== undefined && input.streamId !== streamId)
  ) {
    throw permissionDenied("Rankings are limited to your academic group.");
  }
  if (!Number.isInteger(grade) || grade < 4 || grade > 12) {
    return { entries: [], myRank: null, scope, unavailable: "age-group" as const };
  }

  const store = db();
  const synthetic = isSyntheticEmulatorEnvironment();
  const eligible = (id: string, profile?: Doc, account?: Doc) =>
    account?.role === "student" &&
    account.accountStatus === "active" &&
    account.accountKind === "adult-learner" &&
    account.adultConfirmed === true &&
    profile?.uid === id &&
    profile.accountKind === "adult-learner" &&
    profile.status === "active" &&
    (profile.onboarding as Doc | undefined)?.status === "complete" &&
    profile.boardId === boardId &&
    profile.grade === grade &&
    profile.streamId === streamId;

  if (
    learner.kind !== "adult" ||
    !eligible(learner.uid, learner.profile, (await store.doc(`users/${learner.uid}`).get()).data())
  ) {
    throw permissionDenied("Rankings require an eligible adult learner account.");
  }

  // Scope stamps narrow the scan only. Revalidate every participant before ranking.
  const snap = await store
    .collection("learnerState")
    .where("boardId", "==", boardId)
    .where("grade", "==", grade)
    .where("streamId", "==", streamId)
    .limit(200)
    .get();
  const candidates = snap.docs.filter((d) => num0(d.get("xpTotal")) > 0);
  const records = new Map<string, Doc>();
  if (candidates.length) {
    const collections = ["studentProfiles", "users", ...(synthetic ? [] : ["stagingTesters"])];
    const refs = candidates.flatMap((d) => collections.map((c) => store.doc(`${c}/${d.id}`)));
    for (const record of await store.getAll(...refs)) {
      if (record.exists) records.set(record.ref.path, record.data()!);
    }
  }
  const rows = candidates
    .filter(({ id }) => {
      const profile = records.get(`studentProfiles/${id}`);
      return (
        profile?.leaderboardOptIn === true &&
        eligible(id, profile, records.get(`users/${id}`)) &&
        (synthetic ||
          isActiveCloudStagingAccess(records.get(`stagingTesters/${id}`), id, Date.now()))
      );
    })
    .map((d) => ({ profileId: d.id, data: d.data() }))
    .sort(
      (a, b) =>
        num0(b.data.xpTotal) - num0(a.data.xpTotal) || a.profileId.localeCompare(b.profileId),
    );
  const myIndex = rows.findIndex((r) => r.profileId === learner.profileId);
  const top = rows.slice(0, input.limit ?? 20);
  return {
    entries: top.map((r, i) => ({
      rank: i + 1,
      displayName: `Learner ${i + 1}`,
      xpTotal: num(r.data.xpTotal),
      levelName: levelForXp(num0(r.data.xpTotal)).name,
      isMe: r.profileId === learner.profileId,
    })),
    myRank: myIndex >= 0 ? myIndex + 1 : null,
    myXp: myIndex >= 0 ? num(rows[myIndex]!.data.xpTotal) : 0,
    scope: { boardId, grade, streamId },
    unavailable: null,
  };
});

export const getGamificationConfig = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await loadCmsCaller(request);
  if (!isSuperAdmin(caller)) throw permissionDenied("Only a super-admin may view reward configuration.");
  return {
    xpRules: XP_RULES,
    coinRules: COIN_RULES,
    quizDailyXpCap: QUIZ_DAILY_XP_CAP,
    dailyGoalXp: XP_RULES.dailyGoal,
    levels: LEVELS,
    badges: BADGE_DEFINITIONS,
    rewards: REWARD_CATALOGUE,
  };
});

// Re-exported for route allowlist/docs parity checks.
export const _assessmentCallableNames = [
  "manageAssessment",
  "createAssessment",
  "publishAssessment",
  "archiveAssessment",
  "listAdminAssessments",
  "listAvailableAssessments",
  "startAssessment",
  "getAssessmentAttempt",
  "saveAssessmentAnswers",
  "submitAssessment",
  "getAssessmentResult",
  "gradeSubjectiveAnswer",
  "getAdminAttemptDetail",
  "listMyAttempts",
  "listAdminAttempts",
  "getGamificationSummary",
  "redeemReward",
  "listLeaderboard",
  "getGamificationConfig",
] as const;
