/**
 * Pure learning-progress aggregation (Phase 6G). Unit-tested in isolation.
 *
 * Completion rules (backward-compatible; CMS has no required/optional flag):
 * - Required resources: published `lesson` and `video`.
 * - Supplementary (optional): `note`, `resource` — tracked individually but
 *   never required for topic completion.
 * - `question` / `question_set`: excluded from student learning until
 *   Phase 7 (no answer keys are ever served).
 * - A resource counts completed only when its progress `completedRevisionId`
 *   equals the currently published revision. A meaningful revision change
 *   therefore requires re-completion (history timestamps are preserved).
 * - Topics/chapters/subjects with zero completable units are never
 *   "complete" (empty ≠ complete). Percentages are counts, not mastery.
 */

export type ProgressState = "not_started" | "in_progress" | "completed";

export const STUDENT_RESOURCE_TYPES = ["lesson", "video", "note", "resource"] as const;
export const REQUIRED_RESOURCE_TYPES = ["lesson", "video"] as const;

export function isStudentResourceType(type: unknown): boolean {
  return typeof type === "string" && (STUDENT_RESOURCE_TYPES as readonly string[]).includes(type);
}

export function isRequiredResourceType(type: unknown): boolean {
  return typeof type === "string" && (REQUIRED_RESOURCE_TYPES as readonly string[]).includes(type);
}

export interface ProgressRecordLike {
  readonly state?: string | null;
  readonly completedRevisionId?: string | null;
}

export interface TopicProgressInput {
  /** Required resources published for the topic, with current revision ids. */
  readonly requiredResources: readonly { readonly contentId: string; readonly revisionId: string }[];
  readonly progressByContentId: ReadonlyMap<string, ProgressRecordLike>;
}

export interface UnitProgress {
  readonly state: ProgressState;
  readonly completed: number;
  readonly total: number;
}

/** Aggregate one unit (topic) from its required resources. */
export function topicProgress(input: TopicProgressInput): UnitProgress {
  const total = input.requiredResources.length;
  let completed = 0;
  let started = false;
  for (const resource of input.requiredResources) {
    const record = input.progressByContentId.get(resource.contentId);
    if (!record) continue;
    if (record.state === "completed" && record.completedRevisionId === resource.revisionId) {
      completed += 1;
      started = true;
    } else if (record.state === "in_progress" || record.state === "completed") {
      // Completed against a superseded revision counts as started, not done.
      started = true;
    }
  }
  if (total > 0 && completed === total) {
    return { state: "completed", completed, total };
  }
  return { state: started ? "in_progress" : "not_started", completed, total };
}

/** Aggregate child units (topics → chapter, chapters → subject). */
export function aggregateProgress(
  children: readonly UnitProgress[],
): UnitProgress & { readonly percent: number | null } {
  const total = children.reduce((sum, c) => sum + c.total, 0);
  const completed = children.reduce((sum, c) => sum + c.completed, 0);
  const allComplete = total > 0 && completed === total;
  const anyStarted = children.some((c) => c.state !== "not_started");
  return {
    state: allComplete ? "completed" : anyStarted ? "in_progress" : "not_started",
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : null,
  };
}

/** Effective resource state given current published revision. */
export function effectiveResourceState(
  record: ProgressRecordLike | undefined,
  currentRevisionId: string,
): ProgressState {
  if (!record) return "not_started";
  if (record.state === "completed") {
    return record.completedRevisionId === currentRevisionId ? "completed" : "in_progress";
  }
  return record.state === "in_progress" ? "in_progress" : "not_started";
}
