import { callBackend } from "@/lib/firebase/callable-transport";

/**
 * Client wrappers for CMS callables (Phase 5C–5I). All authorization is
 * server-side; the client never writes CMS collections directly and never
 * supplies trusted roles/owners (server derives them from the token).
 */

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  return callBackend<TArgs, TResult>(name, args);
}

export function accountErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    return String((error as { code: unknown }).code).replace(/^functions\//, "");
  }
  return "unknown";
}

// ---- Chapters & topics ----

export interface ChapterRecord {
  readonly id: string;
  readonly code: string;
  readonly curriculumId: string | null;
  readonly boardId: string | null;
  readonly grade: number | null;
  readonly subjectId: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly chapterNumber: number | null;
  readonly order: number | null;
  readonly objectivesEn: readonly string[];
  readonly objectivesHi: readonly string[];
  readonly prerequisites: readonly string[];
  readonly estimatedMinutes: number | null;
  readonly status: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface TopicRecord {
  readonly id: string;
  readonly code: string;
  readonly chapterId: string | null;
  readonly curriculumId: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly objectivesEn: readonly string[];
  readonly objectivesHi: readonly string[];
  readonly order: number | null;
  readonly estimatedMinutes: number | null;
  readonly difficulty: string | null;
  readonly status: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export async function listChapters(input: {
  curriculumId?: string;
  status?: string;
  search?: string;
  limit?: number;
  cursor?: string;
}): Promise<{ items: readonly ChapterRecord[]; nextCursor?: string | null }> {
  return call("listChapters", input);
}

export async function listTopics(input: {
  curriculumId?: string;
  chapterId?: string;
  status?: string;
  search?: string;
  limit?: number;
  cursor?: string;
}): Promise<{ items: readonly TopicRecord[]; nextCursor?: string | null }> {
  return call("listTopics", input);
}

export async function createChapter(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { id: string }>("createChapter", input);
}

export async function updateChapter(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { updated: boolean }>("updateChapter", input);
}

export async function archiveChapter(id: string) {
  return call<{ id: string }, { archived: boolean }>("archiveChapter", { id });
}

export async function restoreChapter(id: string) {
  return call<{ id: string }, { restored: boolean }>("restoreChapter", { id });
}

export async function createTopic(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { id: string }>("createTopic", input);
}

export async function updateTopic(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { updated: boolean }>("updateTopic", input);
}

export async function archiveTopic(id: string) {
  return call<{ id: string }, { archived: boolean }>("archiveTopic", { id });
}

export async function restoreTopic(id: string) {
  return call<{ id: string }, { restored: boolean }>("restoreTopic", { id });
}

// ---- Contributors ----

export interface ContributorScope {
  readonly boardId: string;
  readonly grade: number | null;
  readonly subjectId: string | null;
  readonly curriculumId: string | null;
}

export interface ContributorApplication {
  readonly id: string;
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly biography: string | null;
  readonly qualifications: string | null;
  readonly experience: string | null;
  readonly subjectsExpertise: readonly string[];
  readonly preferredBoards: readonly string[];
  readonly preferredClasses: readonly number[];
  readonly contentLanguages: readonly string[];
  readonly portfolioUrl: string | null;
  readonly status: string | null;
  readonly reviewerNote: string | null;
  readonly scopes: readonly ContributorScope[];
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export async function submitContributorApplication(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { status: string }>("submitContributorApplication", input);
}

export async function getMyContributorApplication(): Promise<{
  application: ContributorApplication | null;
}> {
  return call<Record<string, never>, { application: ContributorApplication | null }>(
    "getMyContributorApplication",
    {},
  );
}

export async function listContributorApplications(input: { status?: string; limit?: number }) {
  return call<typeof input, { applications: readonly ContributorApplication[] }>(
    "listContributorApplications",
    input,
  );
}

export async function reviewContributorApplication(input: {
  uid: string;
  decision: "approve" | "reject" | "request_info";
  reason?: string;
  scopes?: readonly ContributorScope[];
}) {
  return call<typeof input, { status: string }>("reviewContributorApplication", input);
}

export async function setContributorScopes(uid: string, scopes: readonly ContributorScope[]) {
  return call<{ uid: string; scopes: readonly ContributorScope[] }, { updated: boolean }>(
    "setContributorScopes",
    { uid, scopes },
  );
}

export async function setContributorStatus(
  uid: string,
  status: "suspended" | "approved",
  reason?: string,
) {
  return call<
    { uid: string; status: "suspended" | "approved"; reason?: string },
    { status: string }
  >("setContributorStatus", { uid, status, ...(reason ? { reason } : {}) });
}

export async function getContributorProfile(uid?: string) {
  return call<
    { uid?: string },
    {
      profile: {
        uid: string;
        status: string | null;
        directPublishing: boolean;
        scopes: readonly ContributorScope[];
      } | null;
    }
  >("getContributorProfile", uid ? { uid } : {});
}

// ---- Assets ----

export async function createUploadIntent(input: {
  kind: "video" | "pdf" | "image";
  fileName: string;
  contentType: string;
  sizeBytes: number;
}) {
  return call<typeof input, { assetId: string; path: string; maxBytes: number }>(
    "createUploadIntent",
    input,
  );
}

export async function finalizeAsset(assetId: string) {
  return call<{ assetId: string }, { status: string; detail: string }>("finalizeAsset", {
    assetId,
  });
}

export async function getAsset(assetId: string) {
  return call<{ assetId: string }, { asset: Record<string, unknown> }>("getAsset", { assetId });
}

// ---- Content revisions ----

export interface EditorialEvent {
  action: string;
  actorUid: string;
  revisionId: string;
  reason: string | null;
  at: string | null;
}
export interface ContentRevision {
  readonly version?: string;
  readonly liveRevisionId?: string | null;
  readonly held?: boolean;
  readonly hasChanges?: boolean;
  readonly canModerate?: boolean;
  readonly editedBy?: string;
  readonly publishedBy?: string | null;
  readonly publishedAt?: string | null;
  readonly changeSummary?: string | null;
  readonly publicationMethod?: string | null;
  readonly id: string;
  readonly contentId: string;
  readonly revisionId?: string;
  readonly revisionNumber: number;
  readonly type: string;
  readonly status: string;
  readonly titleEn: string;
  readonly titleHi?: string | null;
  readonly curriculumId: string;
  readonly chapterId?: string | null;
  readonly topicId?: string | null;
  readonly contributorUid: string;
  readonly canAuthor?: boolean;
  readonly canReview?: boolean;
  readonly canPublish?: boolean;
  readonly selfReviewOverride?: boolean;
  readonly isOwnSubmission?: boolean;
  readonly actionable?: boolean;
  readonly language?: string;
  readonly reviewerUid?: string | null;
  readonly reviewComment?: string | null;
  readonly videoSourceType?: string | null;
  readonly externalVideoId?: string | null;
  readonly assetId?: string | null;
  readonly resourceKind?: string | null;
  readonly questionType?: string | null;
  readonly suggestedMarks?: number | null;
  readonly marksTotal?: number | null;
  readonly updatedAt?: string | null;
  readonly createdAt?: string | null;
  readonly [key: string]: unknown;
}

export async function createContentRevision(input: Record<string, unknown>) {
  return call<
    Record<string, unknown>,
    { revisionId: string; contentId: string; revisionNumber: number }
  >("createContentRevision", input);
}

export async function updateContentRevision(input: Record<string, unknown>) {
  return call<Record<string, unknown>, { updated: true; revisionId: string; version: string }>(
    "updateContentRevision",
    input,
  );
}

export async function getContentRevision(revisionId: string) {
  return call<
    { revisionId: string },
    {
      revision: ContentRevision;
      answerKey: Record<string, unknown> | null;
      history: readonly ContentRevision[];
      events: EditorialEvent[];
    }
  >("getContentRevision", { revisionId });
}

export async function listContentRevisions(input: {
  workspace?: boolean;
  types?: readonly string[];
  type?: string;
  status?: string;
  curriculumId?: string;
  chapterId?: string;
  topicId?: string;
  contributorUid?: string;
  language?: string;
  cursor?: string;
  search?: string;
  limit?: number;
}) {
  return call<typeof input, { items: readonly ContentRevision[]; nextCursor?: string | null }>(
    "listContentRevisions",
    input,
  );
}

export async function submitContentForReview(revisionId: string) {
  return call<{ revisionId: string }, { status: string }>("submitContentForReview", {
    revisionId,
  });
}

export async function archiveContentRevision(
  revisionId: string,
  options: { expectedVersion?: string; reason?: string; discard?: boolean } = {},
) {
  const args = { revisionId, ...options };
  return call<typeof args, { status: string }>("archiveContentRevision", args);
}

// ---- Review & publishing ----

export async function listReviewQueue(input: {
  type?: string;
  curriculumId?: string;
  contributorUid?: string;
  status?: "submitted" | "under_review";
  limit?: number;
}) {
  return call<typeof input, { items: readonly ContentRevision[] }>("listReviewQueue", input);
}

export async function startReview(revisionId: string) {
  return call<{ revisionId: string }, { status: string }>("startReview", { revisionId });
}

export async function manageContentDraft(
  revisionId: string,
  operation: "withdraw" | "revise" | "restore" | "history",
  expectedVersion?: string,
) {
  const args = { revisionId, operation, ...(expectedVersion ? { expectedVersion } : {}) };
  return call<typeof args, { revisionId: string }>("manageContentDraft", args);
}
export async function approveRevision(
  revisionId: string,
  comment?: string,
  qualityConfirmed = false,
) {
  return call<
    { revisionId: string; comment?: string; qualityConfirmed: boolean },
    { status: string }
  >("approveRevision", {
    revisionId,
    qualityConfirmed,
    ...(comment ? { comment } : {}),
  });
}

export async function requestRevisionChanges(revisionId: string, comment?: string) {
  return call<{ revisionId: string; comment?: string }, { status: string }>(
    "requestRevisionChanges",
    { revisionId, ...(comment ? { comment } : {}) },
  );
}

export async function rejectRevision(revisionId: string, comment?: string) {
  return call<{ revisionId: string; comment?: string }, { status: string }>("rejectRevision", {
    revisionId,
    ...(comment ? { comment } : {}),
  });
}

export async function publishRevision(revisionId: string, expectedVersion?: string) {
  const args = { revisionId, ...(expectedVersion ? { expectedVersion } : {}) };
  return call<typeof args, { status: string; contentId: string }>("publishRevision", args);
}

export async function unpublishContent(revisionId: string, reason: string) {
  return call<{ revisionId: string; reason: string }, { status: string }>("unpublishContent", {
    revisionId,
    reason,
  });
}

export async function listPublishedContent(input: {
  type?: string;
  curriculumId?: string;
  limit?: number;
}) {
  return call<typeof input, { items: readonly Record<string, unknown>[] }>(
    "listPublishedContent",
    input,
  );
}

// ---- Import ----

export interface ImportRowResult {
  readonly row: number;
  readonly status: "created" | "failed" | "skipped_duplicate";
  readonly id?: string;
  readonly error?: string;
}

export async function importContentRows(input: {
  type: "chapters" | "topics" | "videos" | "notes" | "questions";
  importKey: string;
  dryRun?: boolean;
  rows: readonly Record<string, unknown>[];
}) {
  return call<
    typeof input,
    {
      jobId: string;
      status: string;
      idempotentReplay: boolean;
      results: readonly ImportRowResult[];
    }
  >("importContentRows", input);
}

// ---- Notifications & overview ----

export interface AppNotification {
  readonly id: string;
  readonly type: string | null;
  readonly title: string | null;
  readonly body: string | null;
  readonly relatedId: string | null;
  readonly read: boolean;
  readonly createdAt: string | null;
}

export async function listMyNotifications(unreadOnly = false) {
  return call<{ unreadOnly: boolean }, { notifications: readonly AppNotification[] }>(
    "listMyNotifications",
    { unreadOnly },
  );
}

export async function markNotificationRead(notificationId: string) {
  return call<{ notificationId: string }, { updated: boolean }>("markNotificationRead", {
    notificationId,
  });
}

export interface CmsOverview {
  readonly counts: Record<string, number | null>;
  readonly recentActivity: readonly {
    readonly id: string;
    readonly action: string | null;
    readonly actorUid: string | null;
    readonly createdAt: string | null;
  }[];
}

export async function getCmsOverview() {
  return call<Record<string, never>, CmsOverview>("getCmsOverview", {});
}
