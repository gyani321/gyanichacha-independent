import { countTime, local, defaults } from "../reporting/model";
import { accessFor } from "./access";
import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onCall, HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import {
  assertBackendAccountAccess,
  db,
  loadUserDoc,
  requireVerifiedEmail,
} from "../accounts/provisioning";
import { isSyntheticEmulatorEnvironment } from "../../config/env";
import { computeEffectiveAccess } from "../accounts/state-machine";
import { awardBookmarkCreated, awardForLearningCompletion } from "./gamification";
import {
  aggregateProgress,
  effectiveResourceState,
  isRequiredResourceType,
  isStudentResourceType,
  topicProgress,
  type ProgressRecordLike,
} from "./progress-model";

/**
 * Student learning APIs (Phase 6, Checkpoint 1).
 *
 * Every handler re-authorizes server-side: backend gate (staging membership
 * in cloud), verified + provisioned + active account, guardian consent for
 * fixture learners, completed onboarding, and the full academic parent chain
 * (curriculum board/grade/stream → subject → chapter → topic → published
 * projection → revision still `published`). Bodies are loaded only from the
 * published revision — draft edits never leak, unpublish denies immediately.
 * All queries are equality-only with bounded caps + `truncated` flags
 * (Spark-safe; no composite-index dependencies).
 */

type Doc = Record<string, unknown>;

function isoOf(value: unknown): string | null {
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}
function msOf(value: unknown): number {
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().getTime();
  }
  return 0;
}
function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}
function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function notFound(what: string): HttpsError {
  return new HttpsError("not-found", `${what} was not found.`);
}
function failedPrecondition(message: string): HttpsError {
  return new HttpsError("failed-precondition", message);
}

// ---------------------------------------------------------------------------
// Learner resolution
// ---------------------------------------------------------------------------

export interface ResolvedLearner {
  readonly uid: string;
  readonly profileId: string;
  readonly kind: "adult" | "guardian";
  readonly profile: Doc;
  readonly boardId: string;
  readonly grade: number;
  readonly streamId: string | null;
  readonly contentLanguages: readonly string[];
}

export async function resolveLearner(
  request: CallableRequest,
  learnerId?: string,
): Promise<ResolvedLearner> {
  await assertBackendAccountAccess(request);
  const { uid } = requireVerifiedEmail(request);
  const user = await loadUserDoc(uid);
  if (!user) throw permissionDenied("A provisioned account is required for learning.");
  if (user.accountStatus !== "active") {
    throw permissionDenied("This account is not active.");
  }
  const store = db();
  let profileId: string;
  let kind: "adult" | "guardian";
  if (user.role === "parent") {
    kind = "guardian";
    if (!learnerId) {
      throw new HttpsError("invalid-argument", "learnerId is required for guardian accounts.");
    }
    profileId = learnerId;
    const access = await store.runTransaction(async (tx) => {
      const snaps = await tx.getAll(
        store.doc(`parentLinks/${uid}_${learnerId}`),
        store.doc(`consents/consent_${learnerId}`),
        store.doc(`studentProfiles/${learnerId}`),
      );
      if (!snaps[0]!.exists || !snaps[1]!.exists || !snaps[2]!.exists) return false;
      const link = snaps[0]!.data() as Doc;
      const consent = snaps[1]!.data() as Doc;
      const profile = snaps[2]!.data() as Doc;
      const expiresAtMs =
        consent.expiresAt && typeof (consent.expiresAt as { toMillis?: unknown }).toMillis === "function"
          ? (consent.expiresAt as { toMillis: () => number }).toMillis()
          : null;
      return computeEffectiveAccess({
        linkStatus: str(link.status) ?? "",
        consentStatus: str(consent.status) ?? "",
        consentExpiresAtMs: expiresAtMs,
        profileStatus: str(profile.status) ?? "",
        nowMs: Date.now(),
      });
    });
    if (!access) {
      throw permissionDenied("Guardian consent is required for this learner.");
    }
  } else if (user.role === "student") {
    kind = "adult";
    if (learnerId && learnerId !== uid) {
      throw permissionDenied("Learners can only access their own learning data.");
    }
    profileId = uid;
  } else {
    throw permissionDenied("This account type cannot use the student learning area.");
  }

  const snap = await store.doc(`studentProfiles/${profileId}`).get();
  if (!snap.exists) throw failedPrecondition("Complete onboarding before learning.");
  const profile = snap.data() as Doc;
  const onboarding = (profile.onboarding ?? {}) as Doc;
  if (onboarding.status !== "complete") {
    throw failedPrecondition("Complete onboarding before learning.");
  }
  const boardId = str(profile.boardId);
  const grade = num(profile.grade);
  if (!boardId || grade === null) {
    throw failedPrecondition("Complete onboarding before learning.");
  }
  return {
    uid,
    profileId,
    kind,
    profile,
    boardId,
    grade,
    streamId: str(profile.streamId),
    contentLanguages: Array.isArray(profile.preferredContentLanguages)
      ? (profile.preferredContentLanguages as unknown[]).filter(
          (v): v is string => typeof v === "string",
        )
      : [],
  };
}

const learnerIdField = { learnerId: z.string().trim().min(1).max(200).optional() };

// ---------------------------------------------------------------------------
// Structure loading (bounded, equality-only)
// ---------------------------------------------------------------------------

interface CurriculumDoc {
  readonly id: string;
  readonly boardId: string;
  readonly grade: number;
  readonly streamId: string | null;
  readonly subjectIds: readonly string[];
  readonly status: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
}

function projectCurriculum(id: string, d: Doc): CurriculumDoc {
  const title = (d.title ?? {}) as Doc;
  return {
    id,
    boardId: str(d.boardId) ?? "",
    grade: num(d.grade) ?? 0,
    streamId: str(d.streamId),
    subjectIds: Array.isArray(d.subjectIds)
      ? (d.subjectIds as unknown[]).filter((v): v is string => typeof v === "string")
      : [],
    status: str(d.status),
    titleEn: str(d.titleEn) ?? str(title.en),
    titleHi: str(d.titleHi) ?? str(title.hi),
  };
}

export async function loadEligibleCurricula(
  learner: ResolvedLearner,
): Promise<{ curricula: CurriculumDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("curricula")
    .where("boardId", "==", learner.boardId)
    .where("grade", "==", learner.grade)
    .limit(51)
    .get();
  const curricula = snap.docs
    .map((d) => projectCurriculum(d.id, d.data() as Doc))
    .filter(
      (c) =>
        c.grade === learner.grade &&
        c.status !== "archived" &&
        (c.streamId === null || c.streamId === learner.streamId),
    )
    .sort((a, b) => a.id.localeCompare(b.id));
  return { curricula, truncated: snap.docs.length >= 51 };
}

interface SubjectDoc {
  readonly id: string;
  readonly nameEn: string | null;
  readonly nameHi: string | null;
}

async function loadSubjects(ids: readonly string[]): Promise<Map<string, SubjectDoc>> {
  const store = db();
  const out = new Map<string, SubjectDoc>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    if (chunk.length === 0) continue;
    const snaps = await store.getAll(...chunk.map((id) => store.doc(`subjects/${id}`)));
    for (const snap of snaps) {
      if (!snap.exists) continue;
      const d = snap.data() as Doc;
      if (str(d.status) === "archived") continue;
      const name = (d.name ?? {}) as Doc;
      out.set(snap.id, {
        id: snap.id,
        nameEn: str(d.nameEn) ?? str(name.en) ?? str(d.nameEn),
        nameHi: str(d.nameHi) ?? str(name.hi),
      });
    }
  }
  return out;
}

interface ChapterDoc {
  readonly id: string;
  readonly curriculumId: string;
  readonly subjectId: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly order: number;
}

function projectChapter(id: string, d: Doc): ChapterDoc {
  const title = (d.title ?? {}) as Doc;
  return {
    id,
    curriculumId: str(d.curriculumId) ?? "",
    subjectId: str(d.subjectId),
    titleEn: str(d.titleEn) ?? str(title.en),
    titleHi: str(d.titleHi) ?? str(title.hi),
    descriptionEn: str(d.descriptionEn),
    descriptionHi: str(d.descriptionHi),
    order: num(d.chapterNumber) ?? num(d.order) ?? 9999,
  };
}

async function loadChapters(
  curriculumId: string,
): Promise<{ chapters: ChapterDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("chapters")
    .where("curriculumId", "==", curriculumId)
    .limit(201)
    .get();
  const chapters = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Doc }))
    .filter((row) => str(row.data.status) !== "archived")
    .map((row) => projectChapter(row.id, row.data))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { chapters, truncated: snap.docs.length >= 201 };
}

interface TopicDoc {
  readonly id: string;
  readonly chapterId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly order: number;
}

function projectTopic(id: string, d: Doc): TopicDoc {
  const title = (d.title ?? {}) as Doc;
  return {
    id,
    chapterId: str(d.chapterId) ?? "",
    titleEn: str(d.titleEn) ?? str(title.en),
    titleHi: str(d.titleHi) ?? str(title.hi),
    descriptionEn: str(d.descriptionEn),
    descriptionHi: str(d.descriptionHi),
    order: num(d.order) ?? num(d.chapterNumber) ?? 9999,
  };
}

async function loadTopics(
  chapterId: string,
): Promise<{ topics: TopicDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("topics")
    .where("chapterId", "==", chapterId)
    .limit(201)
    .get();
  const topics = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Doc }))
    .filter((row) => str(row.data.status) !== "archived")
    .map((row) => projectTopic(row.id, row.data))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  return { topics, truncated: snap.docs.length >= 201 };
}

// ---------------------------------------------------------------------------
// Published content
// ---------------------------------------------------------------------------

interface PublishedDoc {
  readonly accessPolicy?: unknown;
  locked?: boolean;
  readonly contentId: string;
  readonly revisionId: string;
  readonly type: string;
  readonly curriculumId: string;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly subjectId: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly language: string | null;
  readonly difficulty: string | null;
  readonly videoSourceType: string | null;
  readonly externalVideoId: string | null;
  readonly resourceKind: string | null;
  readonly assetId: string | null;
  readonly durationSec: number | null;
  readonly readingMinutes: number | null;
  readonly publishedAtMs: number;
}

function projectPublished(id: string, d: Doc): PublishedDoc {
  return {
    accessPolicy: d.accessPolicy,
    contentId: str(d.contentId) ?? id,
    revisionId: str(d.revisionId) ?? "",
    type: str(d.type) ?? "",
    curriculumId: str(d.curriculumId) ?? "",
    chapterId: str(d.chapterId),
    topicId: str(d.topicId),
    subjectId: str(d.subjectId),
    titleEn: str(d.titleEn),
    titleHi: str(d.titleHi),
    descriptionEn: str(d.descriptionEn),
    descriptionHi: str(d.descriptionHi),
    language: str(d.language),
    difficulty: str(d.difficulty),
    videoSourceType: str(d.videoSourceType),
    externalVideoId: str(d.externalVideoId),
    resourceKind: str(d.resourceKind),
    assetId: str(d.assetId),
    durationSec: num(d.durationSec),
    readingMinutes: num(d.readingMinutes),
    publishedAtMs: msOf(d.publishedAt),
  };
}

export function languageAllowed(learner: ResolvedLearner, language: string | null): boolean {
  if (learner.contentLanguages.length === 0) return true;
  return language !== null && learner.contentLanguages.includes(language);
}

async function loadPublishedByTopic(
  learner: ResolvedLearner,
  topicId: string,
): Promise<{ items: PublishedDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("publishedContent")
    .where("topicId", "==", topicId)
    .limit(101)
    .get();
  const items = snap.docs
    .map((d) => projectPublished(d.id, d.data() as Doc))
    .filter(
      (p) =>
        isStudentResourceType(p.type) &&
        languageAllowed(learner, p.language),
    )
    .sort((a, b) => a.publishedAtMs - b.publishedAtMs || a.contentId.localeCompare(b.contentId));
  const access = accessFor(learner);
  await Promise.all(items.map(async (p) => { p.locked = !(await access.allows(p)); }));
  return { items, truncated: snap.docs.length >= 101 };
}

async function loadPublishedByCurriculum(
  learner: ResolvedLearner,
  curriculumId: string,
): Promise<{ items: PublishedDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("publishedContent")
    .where("curriculumId", "==", curriculumId)
    .limit(501)
    .get();
  const items = snap.docs
    .map((d) => projectPublished(d.id, d.data() as Doc))
    .filter(
      (p) =>
        isStudentResourceType(p.type) &&
        languageAllowed(learner, p.language),
    )
    .sort((a, b) => a.publishedAtMs - b.publishedAtMs || a.contentId.localeCompare(b.contentId));
  const access = accessFor(learner);
  await Promise.all(items.map(async (p) => { p.locked = !(await access.allows(p)); }));
  return { items, truncated: snap.docs.length >= 501 };
}

/** Revision must still be the published one; returns revision data or throws. */
async function loadPublishedRevision(
  published: PublishedDoc,
): Promise<Doc> {
  if (!published.revisionId) throw notFound("Learning resource");
  const snap = await db().doc(`contentRevisions/${published.revisionId}`).get();
  if (!snap.exists) throw notFound("Learning resource");
  const data = snap.data() as Doc;
  if (str(data.status) !== "published" || str(data.contentId) !== published.contentId ||
      data.curriculumId !== published.curriculumId || data.type !== published.type) {
    throw notFound("Learning resource");
  }
  return data;
}

// ---------------------------------------------------------------------------
// Progress / bookmarks / state
// ---------------------------------------------------------------------------

interface ProgressDoc extends ProgressRecordLike {
  readonly contentId: string;
  readonly state: string;
  readonly completedRevisionId: string | null;
  readonly firstCompletedAt: string | null;
  readonly completedAt: string | null;
  readonly firstOpenedAt: string | null;
  readonly lastAccessedAt: string | null;
  readonly lastAccessedMs: number;
  readonly videoPositionSec: number | null;
  readonly publishedRevisionId: string | null;
}

async function loadProgressMap(
  profileId: string,
): Promise<{ map: Map<string, ProgressDoc>; truncated: boolean }> {
  const snap = await db()
    .collection("learningProgress")
    .where("learnerProfileId", "==", profileId)
    .limit(501)
    .get();
  const map = new Map<string, ProgressDoc>();
  for (const docSnap of snap.docs) {
    const d = docSnap.data() as Doc;
    const contentId = str(d.contentId) ?? docSnap.id.split("_").slice(1).join("_");
    map.set(contentId, {
      contentId,
      state: str(d.state) ?? "not_started",
      completedRevisionId: str(d.completedRevisionId),
      firstCompletedAt: isoOf(d.firstCompletedAt),
      completedAt: isoOf(d.completedAt),
      firstOpenedAt: isoOf(d.firstOpenedAt),
      lastAccessedAt: isoOf(d.lastAccessedAt),
      lastAccessedMs: msOf(d.lastAccessedAt),
      videoPositionSec: num(d.videoPositionSec),
      publishedRevisionId: str(d.publishedRevisionId),
    });
  }
  return { map, truncated: snap.docs.length >= 501 };
}

interface BookmarkDoc {
  readonly contentId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly type: string | null;
  readonly curriculumId: string | null;
  readonly subjectId: string | null;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly createdAt: string | null;
  readonly createdMs: number;
}

async function loadBookmarks(
  profileId: string,
): Promise<{ items: BookmarkDoc[]; truncated: boolean }> {
  const snap = await db()
    .collection("learningBookmarks")
    .where("learnerProfileId", "==", profileId)
    .limit(501)
    .get();
  const items = snap.docs.map((docSnap) => {
    const d = docSnap.data() as Doc;
    return {
      contentId: str(d.contentId) ?? "",
      titleEn: str(d.titleEn),
      titleHi: str(d.titleHi),
      type: str(d.type),
      curriculumId: str(d.curriculumId),
      subjectId: str(d.subjectId),
      chapterId: str(d.chapterId),
      topicId: str(d.topicId),
      createdAt: isoOf(d.createdAt),
      createdMs: msOf(d.createdAt),
    };
  });
  items.sort((a, b) => b.createdMs - a.createdMs || a.contentId.localeCompare(b.contentId));
  return { items, truncated: snap.docs.length >= 501 };
}

async function loadLearnerState(profileId: string): Promise<Doc | null> {
  const snap = await db().doc(`learnerState/${profileId}`).get();
  return snap.exists ? (snap.data() as Doc) : null;
}

// ---------------------------------------------------------------------------
// Eligibility of a single resource / chain
// ---------------------------------------------------------------------------

async function assertPublishedEligible(
  learner: ResolvedLearner,
  published: PublishedDoc,
  curricula: readonly CurriculumDoc[],
): Promise<void> {
  if (!languageAllowed(learner, published.language)) throw notFound("Learning resource");
  await accessFor(learner).requireAccess(published);
  const curriculum = curricula.find((c) => c.id === published.curriculumId);
  if (!curriculum) throw permissionDenied("This learning resource is not available for you.");
  if (
    published.subjectId &&
    curriculum.subjectIds.length > 0 &&
    !curriculum.subjectIds.includes(published.subjectId)
  ) {
    throw permissionDenied("This learning resource is not available for you.");
  }
  if (published.chapterId) {
    const snap = await db().doc(`chapters/${published.chapterId}`).get();
    if (!snap.exists) throw notFound("Learning resource");
    const d = snap.data() as Doc;
    if (str(d.curriculumId) !== curriculum.id || str(d.status) === "archived") {
      throw notFound("Learning resource");
    }
    if (published.topicId) {
      const tSnap = await db().doc(`topics/${published.topicId}`).get();
      if (!tSnap.exists) throw notFound("Learning resource");
      const td = tSnap.data() as Doc;
      if (str(td.chapterId) !== published.chapterId || str(td.status) === "archived") {
        throw notFound("Learning resource");
      }
    }
  }
}

function chapterBelongsToSubject(
  chapter: ChapterDoc,
  curriculum: CurriculumDoc,
  subjectId: string,
): boolean {
  if (chapter.subjectId) return chapter.subjectId === subjectId;
  return curriculum.subjectIds.length === 1 && curriculum.subjectIds[0] === subjectId;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

const subjectsInput = z.object({ ...learnerIdField }).strict();

async function subjectsSummary(learner: ResolvedLearner) {
    const { curricula, truncated: curriculaTruncated } = await loadEligibleCurricula(learner);
    const subjectIds = [...new Set(curricula.flatMap((c) => c.subjectIds))];
    const subjects = await loadSubjects(subjectIds);
    const { map: progress } = await loadProgressMap(learner.profileId);

    const out: Record<string, unknown>[] = [];
    let truncated = curriculaTruncated;
    for (const curriculum of curricula) {
      const { chapters, truncated: chTrunc } = await loadChapters(curriculum.id);
      truncated = truncated || chTrunc;
      const { items: published, truncated: pubTrunc } = await loadPublishedByCurriculum(
        learner,
        curriculum.id,
      );
      truncated = truncated || pubTrunc;
      // Group published by subject (null subjectId -> sole subject).
      const bySubject = new Map<string, PublishedDoc[]>();
      for (const item of published) {
        const sid =
          item.subjectId ??
          (curriculum.subjectIds.length === 1 ? curriculum.subjectIds[0]! : null);
        if (!sid) continue;
        const list = bySubject.get(sid) ?? [];
        list.push(item);
        bySubject.set(sid, list);
      }
      for (const subjectId of curriculum.subjectIds) {
        const subject = subjects.get(subjectId);
        if (!subject) continue;
        const subjectChapters = chapters.filter((ch) =>
          chapterBelongsToSubject(ch, curriculum, subjectId),
        );
        const subjectPublished = bySubject.get(subjectId) ?? [];
        const required = subjectPublished.filter((p) => !p.locked && isRequiredResourceType(p.type));
        const agg = aggregateProgress(
          required.length > 0
            ? [
                topicProgress({
                  requiredResources: required.map((p) => ({
                    contentId: p.contentId,
                    revisionId: p.revisionId,
                  })),
                  progressByContentId: progress,
                }),
              ]
            : [],
        );
        out.push({
          subjectId,
          curriculumId: curriculum.id,
          nameEn: subject.nameEn ?? subjectId,
          nameHi: subject.nameHi,
          chapterCount: subjectChapters.length,
          publishedResourceCount: subjectPublished.length,
          requiredResourceCount: required.length,
          hasPublishedContent: subjectPublished.length > 0,
          completedRequired: agg.completed,
          totalRequired: agg.total,
          progressPercent: agg.percent,
          state: agg.state,
        });
      }
    }
    out.sort((a, b) => String(a.nameEn).localeCompare(String(b.nameEn)));
    return { subjects: out, truncated };
}

export const getMyLearningSubjects = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(subjectsInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    return subjectsSummary(learner);
  },
);

const subjectChaptersInput = z.object({
  ...learnerIdField,
  curriculumId: z.string().trim().min(1).max(200),
  subjectId: z.string().trim().min(1).max(200),
}).strict();

export const getSubjectChapters = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(subjectChaptersInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const { curricula } = await loadEligibleCurricula(learner);
    const curriculum = curricula.find((c) => c.id === input.curriculumId);
    if (!curriculum || !curriculum.subjectIds.includes(input.subjectId)) {
      throw permissionDenied("This subject is not available for you.");
    }
    const subjects = await loadSubjects([input.subjectId]);
    const subject = subjects.get(input.subjectId);
    if (!subject) throw notFound("Subject");
    const { chapters, truncated } = await loadChapters(curriculum.id);
    const { items: published } = await loadPublishedByCurriculum(learner, curriculum.id);
    const { map: progress } = await loadProgressMap(learner.profileId);

    const byChapter = new Map<string, PublishedDoc[]>();
    for (const item of published) {
      if (!item.chapterId) continue;
      const list = byChapter.get(item.chapterId) ?? [];
      list.push(item);
      byChapter.set(item.chapterId, list);
    }

    const out: Record<string, unknown>[] = [];
    for (const chapter of chapters) {
      if (!chapterBelongsToSubject(chapter, curriculum, input.subjectId)) continue;
      const { topics } = await loadTopics(chapter.id);
      const chapterPublished = byChapter.get(chapter.id) ?? [];
      const required = chapterPublished.filter((p) => !p.locked && isRequiredResourceType(p.type));
      // Topic-level aggregation needs per-topic required sets.
      const perTopic = topics.map((topic) => {
        const topicRequired = required
          .filter((p) => p.topicId === topic.id)
          .map((p) => ({ contentId: p.contentId, revisionId: p.revisionId }));
        return topicProgress({ requiredResources: topicRequired, progressByContentId: progress });
      });
      const agg = aggregateProgress(perTopic);
      out.push({
        chapterId: chapter.id,
        titleEn: chapter.titleEn,
        titleHi: chapter.titleHi,
        descriptionEn: chapter.descriptionEn,
        descriptionHi: chapter.descriptionHi,
        order: chapter.order,
        topicCount: topics.length,
        publishedResourceCount: chapterPublished.length,
        hasPublishedContent: chapterPublished.length > 0,
        completedRequired: agg.completed,
        totalRequired: agg.total,
        progressPercent: agg.percent,
        state: agg.state,
      });
    }
    return {
      subject: { subjectId: subject.id, nameEn: subject.nameEn, nameHi: subject.nameHi },
      curriculumId: curriculum.id,
      chapters: out,
      truncated,
    };
  },
);

const chapterTopicsInput = z.object({
  ...learnerIdField,
  chapterId: z.string().trim().min(1).max(300),
}).strict();

export const getChapterTopics = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(chapterTopicsInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const chapterSnap = await db().doc(`chapters/${input.chapterId}`).get();
    if (!chapterSnap.exists) throw notFound("Chapter");
    const chapterData = chapterSnap.data() as Doc;
    if (str(chapterData.status) === "archived") throw notFound("Chapter");
    const curriculumId = str(chapterData.curriculumId);
    if (!curriculumId) throw notFound("Chapter");
    const { curricula } = await loadEligibleCurricula(learner);
    const curriculum = curricula.find((c) => c.id === curriculumId);
    if (!curriculum) throw permissionDenied("This chapter is not available for you.");
    const chapter = projectChapter(chapterSnap.id, chapterData);
    const subjectId =
      chapter.subjectId ??
      (curriculum.subjectIds.length === 1 ? curriculum.subjectIds[0]! : null);
    if (subjectId && !curriculum.subjectIds.includes(subjectId)) {
      throw permissionDenied("This chapter is not available for you.");
    }
    const subjects = subjectId ? await loadSubjects([subjectId]) : new Map();
    const { topics, truncated } = await loadTopics(chapter.id);
    const { items: published } = await loadPublishedByCurriculum(learner, curriculum.id);
    const { map: progress } = await loadProgressMap(learner.profileId);
    const byTopic = new Map<string, PublishedDoc[]>();
    for (const item of published) {
      if (item.chapterId !== chapter.id || !item.topicId) continue;
      const list = byTopic.get(item.topicId) ?? [];
      list.push(item);
      byTopic.set(item.topicId, list);
    }
    const topicOut = topics.map((topic) => {
      const topicPublished = byTopic.get(topic.id) ?? [];
      const required = topicPublished
        .filter((p) => !p.locked && isRequiredResourceType(p.type))
        .map((p) => ({ contentId: p.contentId, revisionId: p.revisionId }));
      const agg = topicProgress({ requiredResources: required, progressByContentId: progress });
      return {
        topicId: topic.id,
        titleEn: topic.titleEn,
        titleHi: topic.titleHi,
        descriptionEn: topic.descriptionEn,
        descriptionHi: topic.descriptionHi,
        order: topic.order,
        publishedResourceCount: topicPublished.length,
        hasPublishedContent: topicPublished.length > 0,
        completedRequired: agg.completed,
        totalRequired: agg.total,
        state: agg.state,
      };
    });
    return {
      chapter: {
        chapterId: chapter.id,
        titleEn: chapter.titleEn,
        titleHi: chapter.titleHi,
        descriptionEn: chapter.descriptionEn,
        descriptionHi: chapter.descriptionHi,
        order: chapter.order,
        curriculumId: curriculum.id,
        subjectId,
        subjectNameEn: subjectId ? (subjects.get(subjectId)?.nameEn ?? null) : null,
        subjectNameHi: subjectId ? (subjects.get(subjectId)?.nameHi ?? null) : null,
      },
      topics: topicOut,
      truncated,
    };
  },
);

const topicResourcesInput = z.object({
  ...learnerIdField,
  topicId: z.string().trim().min(1).max(300),
}).strict();

function resourceSummary(p: PublishedDoc, record?: ProgressDoc) {
  return {
    contentId: p.contentId,
    revisionId: p.revisionId,
    type: p.type,
    required: !p.locked && isRequiredResourceType(p.type),
    titleEn: p.titleEn,
    titleHi: p.titleHi,
    locked: !!p.locked,
    descriptionEn: p.locked ? null : p.descriptionEn,
    descriptionHi: p.locked ? null : p.descriptionHi,
    language: p.language,
    difficulty: p.difficulty,
    videoSourceType: p.videoSourceType,
    hasExternalVideo: Boolean(p.externalVideoId),
    resourceKind: p.resourceKind,
    hasAsset: Boolean(p.assetId),
    durationSec: p.durationSec,
    readingMinutes: p.readingMinutes,
    publishedAt: p.publishedAtMs ? new Date(p.publishedAtMs).toISOString() : null,
    progressState: record ? effectiveResourceState(record, p.revisionId) : "not_started",
    progressVideoPositionSec: record?.videoPositionSec ?? null,
  };
}

export const getTopicResources = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(topicResourcesInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const topicSnap = await db().doc(`topics/${input.topicId}`).get();
    if (!topicSnap.exists) throw notFound("Topic");
    const topicData = topicSnap.data() as Doc;
    if (str(topicData.status) === "archived") throw notFound("Topic");
    const chapterId = str(topicData.chapterId);
    if (!chapterId) throw notFound("Topic");
    const chapterSnap = await db().doc(`chapters/${chapterId}`).get();
    if (!chapterSnap.exists) throw notFound("Topic");
    const chapterData = chapterSnap.data() as Doc;
    if (str(chapterData.status) === "archived") throw notFound("Topic");
    const curriculumId = str(chapterData.curriculumId);
    if (!curriculumId) throw notFound("Topic");
    const { curricula } = await loadEligibleCurricula(learner);
    const curriculum = curricula.find((c) => c.id === curriculumId);
    if (!curriculum) throw permissionDenied("This topic is not available for you.");
    const chapter = projectChapter(chapterSnap.id, chapterData);
    const subjectId =
      chapter.subjectId ??
      (curriculum.subjectIds.length === 1 ? curriculum.subjectIds[0]! : null);
    const topic = projectTopic(topicSnap.id, topicData);
    const { items, truncated } = await loadPublishedByTopic(learner, topic.id);
    const { map: progress } = await loadProgressMap(learner.profileId);
    return {
      topic: {
        topicId: topic.id,
        titleEn: topic.titleEn,
        titleHi: topic.titleHi,
        descriptionEn: topic.descriptionEn,
        descriptionHi: topic.descriptionHi,
        chapterId: chapter.id,
        chapterTitleEn: chapter.titleEn,
        chapterTitleHi: chapter.titleHi,
        curriculumId: curriculum.id,
        subjectId,
      },
      resources: items
        .filter((p) => p.curriculumId === curriculumId && p.chapterId === chapterId &&
          (!p.subjectId || !curriculum.subjectIds.length || curriculum.subjectIds.includes(p.subjectId)))
        .map((p) => resourceSummary(p, progress.get(p.contentId))),
      truncated,
    };
  },
);

const resourceInput = z.object({
  ...learnerIdField,
  contentId: z.string().trim().min(1).max(300),
}).strict();

async function emulatorSignedUrl(assetId: string): Promise<string | null> {
  try {
    const snap = await db().doc(`assets/${assetId}`).get();
    if (!snap.exists) return null;
    const d = snap.data() as Doc;
    if (str(d.status) !== "verified" || !str(d.path)) return null;
    const file = getStorage().bucket().file(str(d.path)!);
    const [url] = await file.getSignedUrl({
      action: "read",
      expires: Date.now() + 15 * 60 * 1000,
    });
    return url;
  } catch {
    return null;
  }
}

function sanitizeBlocks(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  const out: Record<string, unknown>[] = [];
  for (const block of raw.slice(0, 200)) {
    if (!block || typeof block !== "object") continue;
    const b = block as Doc;
    const type = str(b.type);
    if (!type) continue;
    const clean: Record<string, unknown> = { type };
    if (typeof b.text === "string") clean.text = b.text.slice(0, 5000);
    if (typeof b.level === "number") clean.level = b.level;
    if (Array.isArray(b.items)) {
      clean.items = (b.items as unknown[])
        .filter((v): v is string => typeof v === "string")
        .slice(0, 50)
        .map((v) => v.slice(0, 1000));
    }
    if (Array.isArray(b.rows)) {
      clean.rows = (b.rows as unknown[])
        .map(r=>Array.isArray(r)?r:(r as Doc|null)?.cells)
        .filter((r): r is unknown[] => Array.isArray(r))
        .slice(0, 20)
        .map((r) =>
          (r as unknown[])
            .filter((v): v is string => typeof v === "string")
            .slice(0, 6)
            .map((v) => v.slice(0, 500)),
        );
    }
    // Links: https only (revalidated here; authoring already enforces http(s)).
    if (typeof b.href === "string" && /^https:\/\//i.test(b.href)) {
      clean.href = b.href.slice(0, 1000);
    }
    out.push(clean);
  }
  return out;
}

export async function reportableResource(learner:ResolvedLearner,contentId:string,revisionId:string){
 const snap=await db().doc("publishedContent/"+contentId).get();
 if(!snap.exists)throw notFound("Learning resource");
 const published=projectPublished(contentId,snap.data()!);
 if(!isStudentResourceType(published.type)||published.revisionId!==revisionId)throw notFound("Learning resource");
 await assertPublishedEligible(learner,published,(await loadEligibleCurricula(learner)).curricula);
 await loadPublishedRevision(published);
 return snap;
}

export const getLearningResource = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(resourceInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const snap = await db().doc(`publishedContent/${input.contentId}`).get();
    if (!snap.exists) throw notFound("Learning resource");
    const published = projectPublished(snap.id, snap.data() as Doc);
    if (!isStudentResourceType(published.type)) throw notFound("Learning resource");
    if (!languageAllowed(learner, published.language)) throw notFound("Learning resource");
    const { curricula } = await loadEligibleCurricula(learner);
    await assertPublishedEligible(learner, published, curricula);
    const revision = await loadPublishedRevision(published);

    const { map: progress } = await loadProgressMap(learner.profileId);
    const record = progress.get(published.contentId);
    const { items: bookmarks } = await loadBookmarks(learner.profileId);
    const bookmarked = bookmarks.some((b) => b.contentId === published.contentId);

    // Topic siblings for prev/next (published order).
    let siblings: PublishedDoc[] = [];
    if (published.topicId) {
      const loaded = await loadPublishedByTopic(learner, published.topicId);
      siblings = loaded.items.filter((p) => !p.locked);
    }
    const index = siblings.findIndex((s) => s.contentId === published.contentId);

    // Storage assets: signed URLs only in the emulator, after eligibility.
    const emulator = isSyntheticEmulatorEnvironment();
    let assetUrl: string | null = null;
    if (emulator && published.assetId) {
      assetUrl = await emulatorSignedUrl(published.assetId);
    }
    const imageUrls: Record<string, string> = {};
    if (emulator && Array.isArray(revision.imageAssetIds)) {
      for (const assetId of revision.imageAssetIds as unknown[]) {
        if (typeof assetId !== "string") continue;
        const url = await emulatorSignedUrl(assetId);
        if (url) imageUrls[assetId] = url;
      }
    }

    return {
      contentId: published.contentId,
      revisionId: published.revisionId,
      type: published.type,
      required: isRequiredResourceType(published.type),
      titleEn: published.titleEn,
      titleHi: published.titleHi,
      descriptionEn: published.descriptionEn,
      descriptionHi: published.descriptionHi,
      language: published.language,
      difficulty: published.difficulty,
      curriculumId: published.curriculumId,
      subjectId: published.subjectId,
      chapterId: published.chapterId,
      topicId: published.topicId,
      publishedAt: published.publishedAtMs ? new Date(published.publishedAtMs).toISOString() : null,
      // Type-specific (from the published revision only)
      blocks: published.type === "video" ? [] : sanitizeBlocks(revision.blocks),
      video:
        published.type === "video"
          ? {
              sourceType: published.videoSourceType,
              externalVideoId:
                published.videoSourceType === "external" ? published.externalVideoId : null,
              durationSec: published.durationSec,
              assetUrl,
              requiresStorage: published.videoSourceType === "upload" && !assetUrl,
            }
          : null,
      resource:
        published.type === "note" || published.type === "resource"
          ? {
              kind: published.resourceKind,
              assetUrl,
              requiresStorage: Boolean(published.assetId) && !assetUrl,
              readingMinutes: published.readingMinutes,
            }
          : null,
      imageUrls,
      progress: {
        state: record ? effectiveResourceState(record, published.revisionId) : "not_started",
        videoPositionSec: record?.videoPositionSec ?? null,
        completedAt: record?.completedAt ?? null,
        lastAccessedAt: record?.lastAccessedAt ?? null,
      },
      bookmarked,
      navigation: {
        previousContentId: index > 0 ? siblings[index - 1]!.contentId : null,
        nextContentId:
          index >= 0 && index < siblings.length - 1 ? siblings[index + 1]!.contentId : null,
        topicContentIds: siblings.map((s) => s.contentId),
      },
    };
  },
);

// ---------------------------------------------------------------------------
// Progress writes
// ---------------------------------------------------------------------------

const progressInput = z.object({
  ...learnerIdField,
  contentId: z.string().trim().min(1).max(300),
  action: z.enum(["opened", "checkpoint", "completed"]),
  videoPositionSec: z.number().int().min(0).max(86400).optional(),
}).strict();

export const updateLearningProgress = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(progressInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const snap = await db().doc(`publishedContent/${input.contentId}`).get();
    if (!snap.exists) throw notFound("Learning resource");
    const published = projectPublished(snap.id, snap.data() as Doc);
    if (!isStudentResourceType(published.type)) throw notFound("Learning resource");
    if (!languageAllowed(learner, published.language)) throw notFound("Learning resource");
    const { curricula } = await loadEligibleCurricula(learner);
    await assertPublishedEligible(learner, published, curricula);
    await loadPublishedRevision(published);

    const store = db();
    const progressRef = store.doc(
      `learningProgress/${learner.profileId}_${published.contentId}`,
    );
    const stateRef = store.doc(`learnerState/${learner.profileId}`);
    let newlyCompleted = false;
    const result = await store.runTransaction(async (tx) => {
      const existing = await tx.get(progressRef);
      const now = FieldValue.serverTimestamp();
      const existingData = existing.exists ? (existing.data() as Doc) : null;
      const wasCompletedCurrent =
        existingData?.state === "completed" &&
        str(existingData.completedRevisionId) === published.revisionId;
      const revisionChanged =
        existingData !== null &&
        str(existingData.publishedRevisionId) !== published.revisionId &&
        str(existingData.state) === "completed";
      let state: string;
      if (input.action === "completed") {
        state = "completed";
        newlyCompleted = !wasCompletedCurrent;
      } else if (wasCompletedCurrent && !revisionChanged) {
        state = "completed";
      } else {
        state = "in_progress";
      }
      const patch: Record<string, unknown> = {
        learnerProfileId: learner.profileId,
        contentId: published.contentId,
        curriculumId: published.curriculumId,
        subjectId: published.subjectId,
        chapterId: published.chapterId,
        topicId: published.topicId,
        type: published.type,
        state,
        publishedRevisionId: published.revisionId,
        lastAccessedAt: now,
        updatedAt: now,
      };
      if (!existingData) {
        patch.firstOpenedAt = now;
        patch.createdAt = now;
        patch.completedRevisionId = state === "completed" ? published.revisionId : null;
        patch.firstCompletedAt = state === "completed" ? now : null;
        patch.completedAt = state === "completed" ? now : null;
        patch.videoPositionSec = input.videoPositionSec ?? null;
      } else {
        if (input.action === "completed") {
          patch.completedRevisionId = published.revisionId;
          patch.completedAt =
            str(existingData.completedRevisionId) === published.revisionId &&
            existingData.completedAt
              ? existingData.completedAt
              : now;
          patch.firstCompletedAt = existingData.firstCompletedAt ?? now;
        } else if (revisionChanged) {
          // Historical completion preserved in firstCompletedAt; current
          // revision must be re-completed (completedAt cleared for it).
          patch.completedRevisionId = existingData.completedRevisionId ?? null;
          patch.completedAt = null;
        }
        if (input.videoPositionSec !== undefined) {
          patch.videoPositionSec = input.videoPositionSec;
        }
      }
      tx.set(progressRef, patch, { merge: true });
      tx.set(
        stateRef,
        {
          profileId: learner.profileId,
          lastContentId: published.contentId,
          lastTopicId: published.topicId,
          lastChapterId: published.chapterId,
          lastCurriculumId: published.curriculumId,
          lastSubjectId: published.subjectId,
          lastAccessedAt: now,
          updatedAt: now,
        },
        { merge: true },
      );
      return { state };
    });
    if (newlyCompleted) {
      await db()
        .collection("auditLogs")
        .add({
          action: "learning_resource_completed",
          actorUid: learner.uid,
          subjectUid: learner.profileId,
          contentId: published.contentId,
          revisionId: published.revisionId,
          createdAt: FieldValue.serverTimestamp(),
          schemaVersion: 1,
        })
        .catch(() => undefined);
    }
    // Phase 7 gamification: deterministic awards run whenever a completion
    // is recorded (even on retry of an already-completed resource — event
    // IDs make re-awards impossible). Failures never fail the learning call.
    if (input.action === "completed" && result.state === "completed") {
      await awardForLearningCompletion(
        {
          uid: learner.uid,
          profileId: learner.profileId,
          boardId: learner.boardId,
          grade: learner.grade,
          streamId: learner.streamId,
        },
        published,
      );
    }
    return { contentId: published.contentId, state: result.state };
  },
);

const getProgressInput = z.object({
  ...learnerIdField,
  contentId: z.string().trim().min(1).max(300).optional(),
  topicId: z.string().trim().min(1).max(300).optional(),
}).strict();

export const getLearningProgress = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(getProgressInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const { map: progress, truncated } = await loadProgressMap(learner.profileId);
    if (input.contentId) {
      const record = progress.get(input.contentId);
      return {
        contentId: input.contentId,
        progress: record
          ? {
              state: record.state,
              publishedRevisionId: record.publishedRevisionId,
              completedRevisionId: record.completedRevisionId,
              videoPositionSec: record.videoPositionSec,
              firstOpenedAt: record.firstOpenedAt,
              lastAccessedAt: record.lastAccessedAt,
              completedAt: record.completedAt,
              firstCompletedAt: record.firstCompletedAt,
            }
          : null,
        truncated,
      };
    }
    if (input.topicId) {
      // Validates topic chain via getTopicResources logic path:
      const topicSnap = await db().doc(`topics/${input.topicId}`).get();
      if (!topicSnap.exists) throw notFound("Topic");
      const { items } = await loadPublishedByTopic(learner, input.topicId);
      const required = items
        .filter((p) => !p.locked && isRequiredResourceType(p.type))
        .map((p) => ({ contentId: p.contentId, revisionId: p.revisionId }));
      const agg = topicProgress({ requiredResources: required, progressByContentId: progress });
      return { topicId: input.topicId, ...agg, truncated };
    }
    return {
      items: [...progress.values()].map((r) => ({
        contentId: r.contentId,
        state: r.state,
        publishedRevisionId: r.publishedRevisionId,
        completedRevisionId: r.completedRevisionId,
        videoPositionSec: r.videoPositionSec,
        lastAccessedAt: r.lastAccessedAt,
        completedAt: r.completedAt,
      })),
      truncated,
    };
  },
);

// ---------------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------------

const bookmarkInput = z.object({
  ...learnerIdField,
  contentId: z.string().trim().min(1).max(300),
}).strict();

export const createBookmark = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(bookmarkInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const snap = await db().doc(`publishedContent/${input.contentId}`).get();
    if (!snap.exists) throw notFound("Learning resource");
    const published = projectPublished(snap.id, snap.data() as Doc);
    if (!isStudentResourceType(published.type)) throw notFound("Learning resource");
    if (!languageAllowed(learner, published.language)) throw notFound("Learning resource");
    const { curricula } = await loadEligibleCurricula(learner);
    await assertPublishedEligible(learner, published, curricula);
    await loadPublishedRevision(published);
    const ref = db().doc(`learningBookmarks/${learner.profileId}_${published.contentId}`);
    const existing = await ref.get();
    if (!existing.exists) {
      await ref.set({
        learnerProfileId: learner.profileId,
        contentId: published.contentId,
        titleEn: published.titleEn,
        titleHi: published.titleHi,
        type: published.type,
        curriculumId: published.curriculumId,
        subjectId: published.subjectId,
        chapterId: published.chapterId,
        topicId: published.topicId,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      await awardBookmarkCreated(
        { uid: learner.uid, profileId: learner.profileId },
        published.contentId,
      );
    }
    return { contentId: published.contentId, bookmarked: true, created: !existing.exists };
  },
);

export const removeBookmark = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(bookmarkInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const ref = db().doc(`learningBookmarks/${learner.profileId}_${input.contentId}`);
    const existing = await ref.get();
    if (existing.exists) await ref.delete();
    return { contentId: input.contentId, bookmarked: false, removed: existing.exists };
  },
);

const listBookmarksInput = z.object({
  ...learnerIdField,
  subjectId: z.string().trim().min(1).max(200).optional(),
}).strict();

export const listMyBookmarks = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(listBookmarksInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const { items, truncated } = await loadBookmarks(learner.profileId);
    const filtered = input.subjectId
      ? items.filter((b) => b.subjectId === input.subjectId)
      : items;
    const { curricula } = await loadEligibleCurricula(learner);
    const eligibleIds = new Set(curricula.map((c) => c.id));
    const out: Record<string, unknown>[] = [];
    for (const bookmark of filtered) {
      let available = false;
      if (bookmark.curriculumId && eligibleIds.has(bookmark.curriculumId)) {
        const snap = await db().doc(`publishedContent/${bookmark.contentId}`).get();
        if (snap.exists) {
          const published = projectPublished(snap.id, snap.data() as Doc);
          try {
            await assertPublishedEligible(learner, published, curricula);
            await loadPublishedRevision(published);
            available =
              isStudentResourceType(published.type) &&
              languageAllowed(learner, published.language);
          } catch {
            available = false;
          }
        }
      }
      out.push({ ...bookmark, available });
    }
    return { bookmarks: out, truncated };
  },
);

// ---------------------------------------------------------------------------
// Continue learning / activity / study sessions / dashboard summary
// ---------------------------------------------------------------------------

async function findPublished(publishedId: string): Promise<PublishedDoc | null> {
  const snap = await db().doc(`publishedContent/${publishedId}`).get();
  if (!snap.exists) return null;
  return projectPublished(snap.id, snap.data() as Doc);
}

async function continueLearningFor(
  learner: ResolvedLearner,
): Promise<Record<string, unknown> | null> {
  const { curricula } = await loadEligibleCurricula(learner);
  const { map: progress } = await loadProgressMap(learner.profileId);
  const state = await loadLearnerState(learner.profileId);
  const candidates: string[] = [];
  const lastContentId = state ? str(state.lastContentId) : null;
  if (lastContentId) candidates.push(lastContentId);
  const recent = [...progress.values()]
    .sort((a, b) => b.lastAccessedMs - a.lastAccessedMs)
    .map((r) => r.contentId);
  for (const id of recent) {
    if (!candidates.includes(id)) candidates.push(id);
  }
  for (const contentId of candidates) {
    const published = await findPublished(contentId);
    if (!published || !isStudentResourceType(published.type)) continue;
    if (!languageAllowed(learner, published.language)) continue;
    try {
      await assertPublishedEligible(learner, published, curricula);
      await loadPublishedRevision(published);
    } catch {
      continue;
    }
    const record = progress.get(contentId);
    const stateNow = record
      ? effectiveResourceState(record, published.revisionId)
      : "not_started";
    if (stateNow === "completed") continue;
    return {
      contentId: published.contentId,
      titleEn: published.titleEn,
      titleHi: published.titleHi,
      type: published.type,
      curriculumId: published.curriculumId,
      subjectId: published.subjectId,
      chapterId: published.chapterId,
      topicId: published.topicId,
      state: stateNow,
      videoPositionSec: record?.videoPositionSec ?? null,
    };
  }
  return null;
}

export const getContinueLearning = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(subjectsInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    return { continueLearning: await continueLearningFor(learner) };
  },
);

const activityInput = z.object({
  ...learnerIdField,
  limit: z.number().int().min(1).max(50).optional(),
}).strict();

export const getLearningActivity = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(activityInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const { curricula } = await loadEligibleCurricula(learner);
    const eligibleIds = new Set(curricula.map((c) => c.id));
    const { map: progress, truncated } = await loadProgressMap(learner.profileId);
    const state = await loadLearnerState(learner.profileId);
    const sorted = [...progress.values()].sort(
      (a, b) => b.lastAccessedMs - a.lastAccessedMs,
    );
    const items: Record<string, unknown>[] = [];
    for (const record of sorted.slice(0, input.limit ?? 20)) {
      const published = await findPublished(record.contentId);
      let available = false;
      if (published && eligibleIds.has(published.curriculumId)) {
        try {
          await assertPublishedEligible(learner, published, curricula);
          await loadPublishedRevision(published);
          available = true;
        } catch {
          available = false;
        }
      }
      items.push({
        contentId: record.contentId,
        titleEn: available ? published!.titleEn : null,
        titleHi: available ? published!.titleHi : null,
        type: published?.type ?? record.state,
        subjectId: published?.subjectId ?? null,
        state: published
          ? effectiveResourceState(record, published.revisionId)
          : record.state,
        available,
        firstOpenedAt: record.firstOpenedAt,
        lastAccessedAt: record.lastAccessedAt,
        completedAt: record.completedAt,
      });
    }
    return {
      items,
      totalActiveSeconds: state ? (num(state.totalActiveSeconds) ?? 0) : 0,
      truncated,
    };
  },
);

const studyInput = z.object({
  ...learnerIdField,
  seconds: z.number().int().min(1).max(45),
  pulse: z.object({contentId:z.string().max(200).regex(/^[^/]+$/),session:z.string().uuid(),sequence:z.number().int().min(0).max(100000)}).strict().optional(),
}).strict();

export const recordStudySession = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(studyInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const store = db();
    const ref = store.doc(`learnerState/${learner.profileId}`);
    // The first heartbeat can race the independent "opened" update.
    if (input.pulse?.sequence === 0) {
      const row = await store.doc("publishedContent/" + input.pulse.contentId).get();
      if (!row.exists) throw notFound("Learning resource");
      const resource = projectPublished(row.id,row.data()!);
      if (!isStudentResourceType(resource.type)) throw notFound("Learning resource");
      await assertPublishedEligible(learner,resource,(await loadEligibleCurricula(learner)).curricula);
    }
    const total = await store.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists ? (snap.data() as Doc) : {};
      const current = num(existing.totalActiveSeconds) ?? 0;
      const MAX_TOTAL = 86400 * 366;
      let seconds=input.seconds;
      if(input.pulse){
        const {session,sequence,contentId}=input.pulse;
        const stamp=Date.now();
        const [progress,settings,live,control]=await tx.getAll(store.doc("learningProgress/"+learner.profileId+"_"+contentId),store.doc("learningPreferences/"+learner.profileId),store.doc("publishedContent/"+contentId),store.doc("contentControls/"+contentId));
        if (!live?.exists || control?.get("hold") || !isStudentResourceType(live.get("type"))) return current;
        if (sequence && (!progress?.exists || progress.get("publishedRevisionId") !== live.get("revisionId"))) return current;
        await accessFor(learner,tx).requireAccess(projectPublished(contentId,live.data()!));
        const zone=settings?.get("zone")??defaults.zone;
        const day=local(stamp,zone).day;
        const bucket=store.doc("studyIntervals/"+learner.profileId+"_"+session);
        const prior=await tx.get(bucket);
        if (!prior.exists && sequence !== 0) return current;
        if (prior.exists && (prior.get("sequence") >= sequence || prior.get("contentId") !== contentId || prior.get("revisionId") !== live.get("revisionId"))) return current;
        const previous=Math.max(Number(existing.lastPulseMs??0),Number(prior.get("stamp")??0));
        seconds=prior.exists?countTime(stamp,previous,input.seconds):0;
        const days=prior.get("days")??{};
        days[day]=(days[day]??0)+seconds;
        tx.set(bucket,{profileId:learner.profileId,stamp,sequence,contentId,revisionId:live.get("revisionId"),days,zone,curriculumId:live.get("curriculumId"),subjectId:live.get("subjectId")??null,chapterId:live.get("chapterId")??null,topicId:live.get("topicId")??null});
        tx.set(ref,{lastPulseMs:stamp},{merge:true});
      }
      const next = Math.min(MAX_TOTAL, current + seconds);
      tx.set(
        ref,
        {
          profileId: learner.profileId,
          totalActiveSeconds: next,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
      return next;
    });
    return { totalActiveSeconds: total };
  },
);

export const getLearningDashboard = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const input = parseInput(subjectsInput, request.data ?? {});
    const learner = await resolveLearner(request, input.learnerId);
    const { subjects } = await subjectsSummary(learner);
    const continueLearning = await continueLearningFor(learner);
    const { items: bookmarks, truncated: bookmarksTruncated } = await loadBookmarks(
      learner.profileId,
    );
    const { map: progress, truncated: progressTruncated } = await loadProgressMap(
      learner.profileId,
    );
    const state = await loadLearnerState(learner.profileId);
    const recent = [...progress.values()]
      .sort((a, b) => b.lastAccessedMs - a.lastAccessedMs)
      .slice(0, 5)
      .map((r) => ({
        contentId: r.contentId,
        state: r.state,
        lastAccessedAt: r.lastAccessedAt,
        completedAt: r.completedAt,
      }));
    const completedCount = [...progress.values()].filter(
      (r) => r.state === "completed",
    ).length;
    return {
      profile: {
        profileId: learner.profileId,
        kind: learner.kind,
        displayName: str(learner.profile.displayName),
        boardId: learner.boardId,
        grade: learner.grade,
        streamId: learner.streamId,
        interfaceLanguage: str(learner.profile.interfaceLanguage),
        contentLanguages: [...learner.contentLanguages],
        academicYear: str(learner.profile.academicYear),
      },
      subjects,
      continueLearning,
      recentActivity: recent,
      bookmarks: bookmarks.slice(0, 5).map((b) => ({
        contentId: b.contentId,
        titleEn: b.titleEn,
        titleHi: b.titleHi,
        type: b.type,
        subjectId: b.subjectId,
        createdAt: b.createdAt,
      })),
      bookmarkCount: bookmarks.length,
      completedResourceCount: completedCount,
      totalActiveSeconds: state ? (num(state.totalActiveSeconds) ?? 0) : 0,
      truncated: bookmarksTruncated || progressTruncated,
    };
  },
);
