import { callBackend } from "@/lib/firebase/callable-transport";

/**
 * Client wrappers for Phase 7 assessment + gamification callables.
 * All grading/rewards happen server-side; the client only sends answers
 * and displays server-computed results.
 */

export type AssessmentAnswerValue = string | number | boolean | string[];

export interface AssessmentQuestionView {
  readonly contentId: string;
  readonly revisionId: string;
  readonly questionType: string;
  readonly statementEn: string;
  readonly statementHi: string | null;
  readonly options: readonly { id: string; labelEn: string; labelHi?: string | null }[];
  readonly topicId: string | null;
  readonly subjectId: string | null;
  readonly chapterId: string | null;
  readonly language: string | null;
  readonly marks: number;
}

export interface AssessmentSummary {
  readonly locked?: boolean;
  readonly id: string;
  readonly titleEn: string;
  readonly titleHi: string | null;
  readonly kind: string;
  readonly subjectId: string;
  readonly curriculumId: string;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly questionCount: number;
  readonly maxMarks: number | null;
  readonly timeLimitSec: number | null;
  readonly passPercent: number;
  readonly resultsMode: string;
  readonly bonusOnly: boolean;
}

export interface AttemptSummary {
 readonly assessmentRevisionId:string;
  readonly attemptId: string;
  readonly assessmentId: string | null;
  readonly status: string | null;
  readonly startedAt: string | null;
  readonly expiresAtMs: number | null;
  readonly submittedAt: string | null;
  readonly lateSubmission: boolean;
  readonly questionCount: number;
}

export interface GradedQuestionView {
  readonly contentId: string;
  readonly revisionId: string;
  readonly topicId: string | null;
  readonly status: string;
  readonly marksAwarded: number | null;
  readonly maxMarks: number;
  readonly correctAnswer?: unknown;
  readonly explanationEn?: string | null;
  readonly explanationHi?: string | null;
}

export interface AssessmentGrading {
  readonly scoreAwarded: number;
  readonly maxMarks: number;
  readonly objectiveMax: number;
  readonly percent: number | null;
  readonly passed: boolean | null;
  readonly pendingManual: boolean;
  readonly perQuestion: readonly GradedQuestionView[];
}

export interface GamificationSummary {
  readonly xpTotal: number;
  readonly coinBalance: number;
  readonly coinEarnedTotal: number;
  readonly coinSpentTotal: number;
  readonly level: number;
  readonly levelName: string;
  readonly nextLevelXp: number | null;
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly todayXp: number;
  readonly dailyGoalXp: number;
  readonly dailyGoalMet: boolean;
  readonly counters: {
    readonly lessonsCompleted: number;
    readonly videosCompleted: number;
    readonly quizzesSubmitted: number;
    readonly perfectScores: number;
    readonly chaptersCompleted: number;
    readonly topicsCompleted: number;
    readonly bookmarksCreated: number;
    readonly correctAnswers: number;
  };
  readonly earnedBadges: readonly { readonly badgeId: string; readonly earnedAt: string | null }[];
  readonly badges: readonly { readonly id: string; readonly criteria: string; readonly earned: boolean }[];
  readonly rewards: readonly { readonly id: string; readonly coins: number; readonly kind: string }[];
  readonly entitlements: readonly string[];
  readonly recentCoinTransactions: readonly {
    readonly id: string;
    readonly amount: number | null;
    readonly reason: string | null;
    readonly relatedId: string | null;
    readonly balanceAfter: number | null;
    readonly createdAt: string | null;
  }[];
}

export interface LeaderboardResult {
  readonly entries: readonly {
    readonly rank: number;
    readonly displayName: string;
    readonly xpTotal: number | null;
    readonly levelName: string | null;
    readonly isMe: boolean;
  }[];
  readonly myRank: number | null;
  readonly myXp: number;
  readonly scope: { readonly boardId: string; readonly grade: number; readonly streamId: string | null };
  readonly unavailable: string | null;
}

function learnerArgs(learnerId?: string): Record<string, unknown> {
  return learnerId ? { learnerId } : {};
}

export async function listAvailableAssessments(learnerId?: string, topicId?: string): Promise<AssessmentSummary[]> {
  const result = await callBackend<Record<string, unknown>, { items: AssessmentSummary[] }>(
    "listAvailableAssessments",
    { ...learnerArgs(learnerId), ...(topicId ? { topicId } : {}) },
  );
  return result.items;
}

export async function startAssessment(assessmentId: string, learnerId?: string) {
  return callBackend<Record<string, unknown>, { attemptId: string; assessmentRevisionId:string;resumed: boolean; questions: AssessmentQuestionView[]; expiresAtMs: number | null }>(
    "startAssessment",
    { ...learnerArgs(learnerId), assessmentId },
  );
}

export async function getAssessmentAttempt(attemptId: string, learnerId?: string) {
  return callBackend<Record<string, unknown>, AttemptSummary & { questions: AssessmentQuestionView[]; answers: Record<string, AssessmentAnswerValue>; markedForReview: string[] }>(
    "getAssessmentAttempt",
    { ...learnerArgs(learnerId), attemptId },
  );
}

export async function saveAssessmentAnswers(
  attemptId: string,
  answers: Record<string, AssessmentAnswerValue>,
  markedForReview: readonly string[],
  learnerId?: string,
) {
  return callBackend<Record<string, unknown>, { saved: boolean }>("saveAssessmentAnswers", {
    ...learnerArgs(learnerId),
    attemptId,
    answers,
    markedForReview: [...markedForReview],
  });
}

export async function submitAssessment(attemptId: string, answers: Record<string, AssessmentAnswerValue>, learnerId?: string) {
  return callBackend<Record<string, unknown>, { status: string; lateSubmission: boolean; grading: AssessmentGrading }>(
    "submitAssessment",
    { ...learnerArgs(learnerId), attemptId, answers },
  );
}

export async function getAssessmentResult(attemptId: string, learnerId?: string) {
  return callBackend<Record<string, unknown>, { attemptId: string; assessmentId: string | null; status: string | null; submittedAt: string | null; lateSubmission: boolean; resultsMode: string; grading: AssessmentGrading }>(
    "getAssessmentResult",
    { ...learnerArgs(learnerId), attemptId },
  );
}

export async function listMyAttempts(learnerId?: string): Promise<AttemptSummary[]> {
  const result = await callBackend<Record<string, unknown>, { items: AttemptSummary[] }>("listMyAttempts", {
    ...learnerArgs(learnerId),
    limit: 50,
  });
  return result.items;
}

export async function getGamificationSummary(learnerId?: string): Promise<GamificationSummary> {
  return callBackend<Record<string, unknown>, GamificationSummary>("getGamificationSummary", learnerArgs(learnerId));
}

export async function redeemReward(rewardId: string, learnerId?: string) {
  return callBackend<Record<string, unknown>, { rewardId: string; coinsSpent: number; balanceAfter: number }>(
    "redeemReward",
    { ...learnerArgs(learnerId), rewardId },
  );
}

export async function listLeaderboard(learnerId?: string): Promise<LeaderboardResult> {
  return callBackend<Record<string, unknown>, LeaderboardResult>("listLeaderboard", { ...learnerArgs(learnerId), limit: 20 });
}

// ---- Admin assessment management (Phase 7M) ----

export interface AdminAssessmentRow {
  readonly id: string;
  readonly titleEn: string;
  readonly titleHi?: string | null;
  readonly kind: string;
  readonly boardId: string;
  readonly grade: number;
  readonly subjectId: string;
  readonly curriculumId: string;
  readonly topicId?: string | null;
  readonly status: string;
  readonly questionCount: number;
  readonly maxMarks: number | null;
  readonly bonusOnly: boolean;
  readonly updatedAt?: string | null;
}

export async function listAdminAssessments(status?: string): Promise<AdminAssessmentRow[]> {
  const result = await callBackend<Record<string, unknown>, { items: AdminAssessmentRow[] }>(
    "listAdminAssessments",
    { ...(status ? { status } : {}), limit: 50 },
  );
  return result.items;
}

export interface CreateAssessmentInput {
  readonly titleEn: string;
  readonly titleHi?: string;
  readonly kind: "practice" | "chapter_test" | "subject_test";
  readonly curriculumId: string;
  readonly subjectId: string;
  readonly chapterId?: string | null;
  readonly topicId?: string | null;
  readonly streamId?: string | null;
  readonly language?: string | null;
  readonly questions: readonly { contentId: string; revisionId: string; marks?: number }[];
  readonly passPercent: number;
  readonly timeLimitSec?: number | null;
  readonly maxAttempts?: number | null;
  readonly negativePerWrong: number;
  readonly resultsMode: "full" | "score_only";
  readonly bonusOnly?: boolean;
}

export async function createAssessment(input: CreateAssessmentInput) {
  return callBackend<CreateAssessmentInput, { assessmentId: string }>("createAssessment", input);
}

export async function publishAssessment(assessmentId: string) {
  return callBackend<{ assessmentId: string }, { status: string }>("publishAssessment", { assessmentId });
}

export async function archiveAssessment(assessmentId: string) {
  return callBackend<{ assessmentId: string }, { status: string }>("archiveAssessment", { assessmentId });
}

export async function listAdminAttempts(status?: string) {
  return callBackend<Record<string, unknown>, { items: readonly Record<string, unknown>[] }>(
    "listAdminAttempts",
    { ...(status ? { status } : {}), limit: 20 },
  );
}

export async function getAdminAttemptDetail(attemptId: string) {
  return callBackend<
    { attemptId: string },
    {
      attemptId: string;
      assessmentId: string | null;
      profileId: string | null;
      status: string | null;
      questions: AssessmentQuestionView[];
      answers: Record<string, AssessmentAnswerValue>;
      manualMarks: Record<string, number>;
      grading: AssessmentGrading | null;
    }
  >("getAdminAttemptDetail", { attemptId });
}

export async function gradeSubjectiveAnswer(attemptId: string, contentId: string, marksAwarded: number) {
  return callBackend<
    { attemptId: string; contentId: string; marksAwarded: number },
    { status: string; grading: AssessmentGrading }
  >("gradeSubjectiveAnswer", { attemptId, contentId, marksAwarded });
}

export async function getGamificationConfig() {
  return callBackend<
    Record<string, never>,
    {
      xpRules: Record<string, number>;
      coinRules: Record<string, number>;
      quizDailyXpCap: number;
      dailyGoalXp: number;
      levels: readonly { minXp: number; name: string }[];
      badges: readonly { id: string; criteria: string }[];
      rewards: readonly { id: string; coins: number; kind: string }[];
    }
  >("getGamificationConfig", {});
}
