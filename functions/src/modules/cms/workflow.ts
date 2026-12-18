/**
 * Unified CMS content lifecycle (Phase 5G core, built with the CMS
 * foundation). Pure transition table — unit-tested independently of
 * Firestore. Server callables enforce these transitions transactionally;
 * submitted/approved/published revisions are immutable.
 */

export const CONTENT_TYPES = [
  "video",
  "note",
  "lesson",
  "resource",
  "question",
  "question_set",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const REVISION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "changes_requested",
  "rejected",
  "approved",
  "published",
  "unpublished",
  "archived",
] as const;
export type RevisionStatus = (typeof REVISION_STATUSES)[number];

const TRANSITIONS: Readonly<Record<RevisionStatus, readonly RevisionStatus[]>> = {
  draft: ["submitted", "archived"],
  submitted: ["under_review", "archived", "draft"],
  under_review: ["draft", "approved", "changes_requested", "rejected", "archived"],
  changes_requested: ["submitted", "archived"],
  rejected: ["archived"],
  approved: ["published", "archived"],
  published: ["unpublished"],
  unpublished: ["archived"],
  archived: ["draft"],
};

export function canTransition(from: RevisionStatus, to: RevisionStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Revisions in these states may be edited (by owner-contributor or editor/super-admin). */
export function isEditable(status: RevisionStatus): boolean {
  return status === "draft" || status === "changes_requested";
}

/** Approved and published revisions are immutable for everyone, including staff. */
export function isImmutable(status: RevisionStatus): boolean {
  return (
    status === "submitted" ||
    status === "under_review" ||
    status === "approved" ||
    status === "published"
  );
}

export const APPLICATION_STATUSES = [
  "pending",
  "under_review",
  "approved",
  "rejected",
  "withdrawn",
  "suspended",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

const APPLICATION_TRANSITIONS: Readonly<Record<ApplicationStatus, readonly ApplicationStatus[]>> = {
  pending: ["under_review", "approved", "rejected", "withdrawn"],
  under_review: ["approved", "rejected", "withdrawn"],
  approved: ["suspended"],
  rejected: [],
  withdrawn: [],
  suspended: ["approved"],
};

export function canTransitionApplication(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return APPLICATION_TRANSITIONS[from].includes(to);
}
