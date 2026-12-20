import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import type { CallableRequest } from "firebase-functions/v2/https";
import { HttpsError } from "firebase-functions/v2/https";
import {
  assertBackendAccountAccess,
  db,
  loadUserDoc,
  requireVerifiedEmail,
  writeAudit,
} from "../accounts/provisioning";
import { hasPermission } from "../admin/permissions";
import { permissionDenied } from "../../utils/errors";

/**
 * Shared CMS authorization helpers (Phase 5C–5I). Every callable re-reads
 * the authoritative `users/{uid}` document; stored role/status — never
 * client-submitted claims beyond the verified token identity — decide
 * access. Contributor scope checks read `contributorProfiles/{uid}`.
 */

export interface CmsCaller {
  readonly uid: string;
  readonly role: string;
  readonly accountKind: string | null;
  readonly accountStatus: string | null;
  readonly directPublishing?: boolean;
}

export interface ContributorScope {
  readonly boardId: string;
  readonly grade: number | null;
  readonly subjectId: string | null;
  readonly curriculumId: string | null;
}

export interface CurriculumRef {
  readonly id: string;
  readonly boardId: string;
  readonly grade: number;
  readonly subjectId: string | null;
  readonly subjectIds: readonly string[];
  readonly streamId: string | null;
  readonly status: string | null;
}

export function failedPrecondition(message: string): HttpsError {
  return new HttpsError("failed-precondition", message);
}

export function alreadyExists(what: string): HttpsError {
  return new HttpsError("already-exists", `${what} already exists.`);
}

/** Verified + provisioned + active caller (any role). */
export async function loadCmsCaller(request: CallableRequest): Promise<CmsCaller> {
  await assertBackendAccountAccess(request);
  const { uid } = requireVerifiedEmail(request);
  const user = await loadUserDoc(uid);
  if (!user) {
    throw permissionDenied("An active provisioned account is required.");
  }
  const accountStatus =
    typeof (user as Record<string, unknown>).accountStatus === "string"
      ? String((user as Record<string, unknown>).accountStatus)
      : null;
  if (accountStatus !== "active") {
    throw permissionDenied("This account is not active.");
  }
  return {
    uid,
    role: typeof user.role === "string" ? user.role : "",
    accountKind:
      typeof (user as Record<string, unknown>).accountKind === "string"
        ? String((user as Record<string, unknown>).accountKind)
        : null,
    directPublishing: (user as Record<string,unknown>).directPublishing===true,
    accountStatus,
  };
}

export function isEditorOrAbove(caller: CmsCaller): boolean {
  return hasPermission(caller.role, "content.write");
}

export function isSuperAdmin(caller: CmsCaller): boolean {
  return caller.role === "super-admin";
}

export async function loadContributorProfile(
  store: Firestore,
  uid: string,
): Promise<{ status: string; scopes: ContributorScope[];directPublishing:boolean } | null> {
  const snap = await store.doc(`contributorProfiles/${uid}`).get();
  if (!snap.exists) return null;
  const data = snap.data() as Record<string, unknown>;
  const scopes = Array.isArray(data.scopes)
    ? (data.scopes as Record<string, unknown>[]).map((scope) => ({
        boardId: String(scope.boardId ?? ""),
        grade: typeof scope.grade === "number" ? scope.grade : null,
        subjectId: typeof scope.subjectId === "string" ? scope.subjectId : null,
        curriculumId: typeof scope.curriculumId === "string" ? scope.curriculumId : null,
      }))
    : [];
  return { status: typeof data.status === "string" ? data.status : "pending", scopes,directPublishing:data.directPublishing===true };
}

/** True when any scope covers the curriculum. Null scope fields are wildcards. */
export function scopeMatches(
  scopes: readonly ContributorScope[],
  curriculum: CurriculumRef,
  subjectHint?: string | null,
): boolean {
  const effectiveSubject = subjectHint ?? curriculum.subjectId;
  return scopes.some(
    (scope) =>
      scope.boardId === curriculum.boardId &&
      (scope.grade == null || scope.grade === curriculum.grade) &&
      (scope.subjectId == null ||
        scope.subjectId === effectiveSubject ||
        (effectiveSubject === null && curriculum.subjectIds.includes(scope.subjectId))) &&
      (scope.curriculumId == null || scope.curriculumId === curriculum.id),
  );
}

/**
 * Gate for content creation/submission: editor/super-admin bypass scopes;
 * contributors need an approved profile covering the curriculum.
 */
export async function assertCanAuthorInCurriculum(
  caller: CmsCaller,
  curriculum: CurriculumRef,
  subjectHint?: string | null,
): Promise<void> {
  if (isEditorOrAbove(caller)) return;
  if (caller.role !== "contributor") {
    throw permissionDenied("This account cannot author educational content.");
  }
  const profile = await loadContributorProfile(db(), caller.uid);
  if (!profile || profile.status !== "approved") {
    throw permissionDenied("Contributor access is not currently approved for this account.");
  }
  if (!scopeMatches(profile.scopes, curriculum, subjectHint)) {
    throw permissionDenied("This curriculum is outside your assigned contributor scopes.");
  }
}

export async function loadCurriculumRef(
  store: Firestore,
  curriculumId: string,
): Promise<CurriculumRef> {
  const snap = await store.doc(`curricula/${curriculumId}`).get();
  if (!snap.exists) {
    throw new HttpsError("not-found", `Curriculum ${curriculumId} was not found.`);
  }
  const d = snap.data() as Record<string, unknown>;
  return {
    id: snap.id,
    boardId: typeof d.boardId === "string" ? d.boardId : "",
    grade: typeof d.grade === "number" ? d.grade : 0,
    subjectId: typeof d.subjectId === "string" ? d.subjectId : null,
    subjectIds: Array.isArray(d.subjectIds)
      ? (d.subjectIds as unknown[]).filter((v): v is string => typeof v === "string")
      : [],
    streamId: typeof d.streamId === "string" ? d.streamId : null,
    status: typeof d.status === "string" ? d.status : null,
  };
}

export async function assertParentChainValid(
  store: Firestore,
  curriculum: CurriculumRef,
  chapterId: string | null,
  topicId: string | null,
): Promise<void> {
  if (curriculum.status === "archived") {
    throw failedPrecondition("The curriculum is archived and cannot accept content.");
  }
  if (chapterId) {
    const chapter = await store.doc(`chapters/${chapterId}`).get();
    if (!chapter.exists) {
      throw new HttpsError("not-found", `Chapter ${chapterId} was not found.`);
    }
    const cd = chapter.data() as Record<string, unknown>;
    if (cd.curriculumId !== curriculum.id) {
      throw failedPrecondition("The chapter does not belong to this curriculum.");
    }
    if (cd.status === "archived") {
      throw failedPrecondition("The chapter is archived.");
    }
  }
  if (topicId) {
    if (!chapterId) {
      throw failedPrecondition("A topic requires its chapter.");
    }
    const topic = await store.doc(`topics/${topicId}`).get();
    if (!topic.exists) {
      throw new HttpsError("not-found", `Topic ${topicId} was not found.`);
    }
    const td = topic.data() as Record<string, unknown>;
    if (td.chapterId !== chapterId) {
      throw failedPrecondition("The topic does not belong to this chapter.");
    }
    if (td.status === "archived") {
      throw failedPrecondition("The topic is archived.");
    }
  }
}

export async function notify(
  tx: Transaction,
  recipientUid: string,
  type: string,
  title: string,
  body: string,
  relatedId: string | null,
): Promise<void> {
  const ref = db().collection("notifications").doc();
  await tx.set(ref, {
    uid: recipientUid,
    type,
    title,
    body,
    relatedId,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function auditInTx(
  tx: Transaction,
  callerUid: string,
  action: string,
  subjectUid: string,
  source: string,
  review?: {revisionId:string;selfReviewOverride:boolean;reason:string|null},
): Promise<void> {
  await writeAudit(tx, { action, actorUid: callerUid, subjectUid, source, ...review });
}

export function isoOf(value: unknown): string | null {
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

/**
 * The callable SDK serializes `undefined` object fields as `null`, which
 * fails `.optional()` string schemas. Strip null-valued keys recursively
 * before parsing so absent optional fields stay absent (CMS schemas only).
 */
export function stripNullValues<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripNullValues(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry !== null) out[key] = stripNullValues(entry);
    }
    return out as T;
  }
  return value;
}
