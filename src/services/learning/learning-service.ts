import { callBackend } from "@/lib/firebase/callable-transport";

/**
 * Client wrappers for Phase 6 student learning callables. All authorization
 * is server-side; the client passes only academic identifiers (never a
 * learner identity for another user — guardian mode passes `learnerId`,
 * which the server re-authorizes against consent links).
 */

export type LearningProgressState = "not_started" | "in_progress" | "completed";

export interface LearningSubjectSummary {
  readonly subjectId: string;
  readonly curriculumId: string;
  readonly nameEn: string;
  readonly nameHi: string | null;
  readonly chapterCount: number;
  readonly publishedResourceCount: number;
  readonly requiredResourceCount: number;
  readonly hasPublishedContent: boolean;
  readonly completedRequired: number;
  readonly totalRequired: number;
  readonly progressPercent: number | null;
  readonly state: LearningProgressState;
}

export interface LearningChapterSummary {
  readonly chapterId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly order: number;
  readonly topicCount: number;
  readonly publishedResourceCount: number;
  readonly hasPublishedContent: boolean;
  readonly completedRequired: number;
  readonly totalRequired: number;
  readonly progressPercent: number | null;
  readonly state: LearningProgressState;
}

export interface LearningTopicSummary {
  readonly topicId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly order: number;
  readonly publishedResourceCount: number;
  readonly hasPublishedContent: boolean;
  readonly completedRequired: number;
  readonly totalRequired: number;
  readonly state: LearningProgressState;
}

export interface LearningResourceSummary {
  readonly locked?: boolean;
  readonly contentId: string;
  readonly revisionId: string;
  readonly type: string;
  readonly required: boolean;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly language: string | null;
  readonly difficulty: string | null;
  readonly videoSourceType: string | null;
  readonly hasExternalVideo: boolean;
  readonly resourceKind: string | null;
  readonly hasAsset: boolean;
  readonly durationSec: number | null;
  readonly readingMinutes: number | null;
  readonly publishedAt: string | null;
  readonly progressState: LearningProgressState;
  readonly progressVideoPositionSec: number | null;
}

export interface LearningBlock {
  readonly type: string;
  readonly text?: string;
  readonly level?: number;
  readonly items?: readonly string[];
  readonly rows?: readonly (readonly string[])[];
  readonly href?: string;
}

export interface LearningResourceDetail {
  readonly contentId: string;
  readonly revisionId: string;
  readonly type: string;
  readonly required: boolean;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly language: string | null;
  readonly difficulty: string | null;
  readonly curriculumId: string;
  readonly subjectId: string | null;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly publishedAt: string | null;
  readonly blocks: readonly LearningBlock[];
  readonly video: {
    readonly sourceType: string | null;
    readonly externalVideoId: string | null;
    readonly durationSec: number | null;
    readonly assetUrl: string | null;
    readonly requiresStorage: boolean;
  } | null;
  readonly resource: {
    readonly kind: string | null;
    readonly assetUrl: string | null;
    readonly requiresStorage: boolean;
    readonly readingMinutes: number | null;
  } | null;
  readonly imageUrls: Readonly<Record<string, string>>;
  readonly progress: {
    readonly state: LearningProgressState;
    readonly videoPositionSec: number | null;
    readonly completedAt: string | null;
    readonly lastAccessedAt: string | null;
  };
  readonly bookmarked: boolean;
  readonly navigation: {
    readonly previousContentId: string | null;
    readonly nextContentId: string | null;
    readonly topicContentIds: readonly string[];
  };
}

export interface ContinueLearning {
  readonly contentId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly type: string;
  readonly curriculumId: string;
  readonly subjectId: string | null;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly state: LearningProgressState;
  readonly videoPositionSec: number | null;
}

export interface LearningBookmark {
  readonly contentId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly type: string | null;
  readonly curriculumId: string | null;
  readonly subjectId: string | null;
  readonly chapterId: string | null;
  readonly topicId: string | null;
  readonly createdAt: string | null;
  readonly available: boolean;
}

export interface LearningActivityItem {
  readonly contentId: string;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly type: string;
  readonly subjectId: string | null;
  readonly state: LearningProgressState;
  readonly available: boolean;
  readonly firstOpenedAt: string | null;
  readonly lastAccessedAt: string | null;
  readonly completedAt: string | null;
}

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  return callBackend<TArgs, TResult>(name, args);
}

function withLearner(learnerId?: string): Record<string, string> {
  return learnerId ? { learnerId } : {};
}

export async function getMyLearningSubjects(
  learnerId?: string,
): Promise<{ subjects: LearningSubjectSummary[]; truncated: boolean }> {
  return call("getMyLearningSubjects", withLearner(learnerId));
}

export async function getSubjectChapters(
  curriculumId: string,
  subjectId: string,
  learnerId?: string,
): Promise<{
  subject: { subjectId: string; nameEn: string | null; nameHi: string | null };
  curriculumId: string;
  chapters: LearningChapterSummary[];
  truncated: boolean;
}> {
  return call("getSubjectChapters", { curriculumId, subjectId, ...withLearner(learnerId) });
}

export async function getChapterTopics(
  chapterId: string,
  learnerId?: string,
): Promise<{
  chapter: {
    chapterId: string;
    titleEn: string | null;
    titleHi: string | null;
    descriptionEn: string | null;
    descriptionHi: string | null;
    order: number;
    curriculumId: string;
    subjectId: string | null;
    subjectNameEn: string | null;
    subjectNameHi: string | null;
  };
  topics: LearningTopicSummary[];
  truncated: boolean;
}> {
  return call("getChapterTopics", { chapterId, ...withLearner(learnerId) });
}

export async function getTopicResources(
  topicId: string,
  learnerId?: string,
): Promise<{
  topic: {
    topicId: string;
    titleEn: string | null;
    titleHi: string | null;
    descriptionEn: string | null;
    descriptionHi: string | null;
    chapterId: string;
    chapterTitleEn: string | null;
    chapterTitleHi: string | null;
    curriculumId: string;
    subjectId: string | null;
  };
  resources: LearningResourceSummary[];
  truncated: boolean;
}> {
  return call("getTopicResources", { topicId, ...withLearner(learnerId) });
}

export async function getLearningResource(
  contentId: string,
  learnerId?: string,
): Promise<LearningResourceDetail> {
  return call("getLearningResource", { contentId, ...withLearner(learnerId) });
}

export async function updateLearningProgress(
  contentId: string,
  action: "opened" | "checkpoint" | "completed",
  options: { videoPositionSec?: number; learnerId?: string } = {},
): Promise<{ contentId: string; state: string }> {
  return call("updateLearningProgress", {
    contentId,
    action,
    ...(options.videoPositionSec !== undefined
      ? { videoPositionSec: options.videoPositionSec }
      : {}),
    ...withLearner(options.learnerId),
  });
}

export async function createBookmark(
  contentId: string,
  learnerId?: string,
): Promise<{ contentId: string; bookmarked: boolean; created: boolean }> {
  return call("createBookmark", { contentId, ...withLearner(learnerId) });
}

export async function removeBookmark(
  contentId: string,
  learnerId?: string,
): Promise<{ contentId: string; bookmarked: boolean; removed: boolean }> {
  return call("removeBookmark", { contentId, ...withLearner(learnerId) });
}

export async function listMyBookmarks(
  options: { subjectId?: string; learnerId?: string } = {},
): Promise<{ bookmarks: LearningBookmark[]; truncated: boolean }> {
  return call("listMyBookmarks", {
    ...(options.subjectId ? { subjectId: options.subjectId } : {}),
    ...withLearner(options.learnerId),
  });
}

export async function getContinueLearning(
  learnerId?: string,
): Promise<{ continueLearning: ContinueLearning | null }> {
  return call("getContinueLearning", withLearner(learnerId));
}

export async function getLearningActivity(
  options: { limit?: number; learnerId?: string } = {},
): Promise<{ items: LearningActivityItem[]; totalActiveSeconds: number; truncated: boolean }> {
  return call("getLearningActivity", {
    ...(options.limit ? { limit: options.limit } : {}),
    ...withLearner(options.learnerId),
  });
}

export async function recordStudySession(
  seconds: number,
  learnerId?: string,
  pulse?: {contentId:string;session:string;sequence:number},
): Promise<{ totalActiveSeconds: number }> {
  return call("recordStudySession", { seconds, ...(pulse?{pulse}:{}), ...withLearner(learnerId) });
}

export interface LearningDashboardSummary {
  readonly profile: {
    readonly profileId: string;
    readonly kind: string;
    readonly displayName: string | null;
    readonly boardId: string;
    readonly grade: number;
    readonly streamId: string | null;
    readonly interfaceLanguage: string | null;
    readonly contentLanguages: readonly string[];
    readonly academicYear: string | null;
  };
  readonly subjects: LearningSubjectSummary[];
  readonly continueLearning: ContinueLearning | null;
  readonly recentActivity: readonly {
    readonly contentId: string;
    readonly state: string;
    readonly lastAccessedAt: string | null;
    readonly completedAt: string | null;
  }[];
  readonly bookmarks: readonly {
    readonly contentId: string;
    readonly titleEn: string | null;
    readonly titleHi: string | null;
    readonly type: string | null;
    readonly subjectId: string | null;
    readonly createdAt: string | null;
  }[];
  readonly bookmarkCount: number;
  readonly completedResourceCount: number;
  readonly totalActiveSeconds: number;
  readonly truncated: boolean;
}

export async function getLearningDashboard(
  learnerId?: string,
): Promise<LearningDashboardSummary> {
  return call("getLearningDashboard", withLearner(learnerId));
}
