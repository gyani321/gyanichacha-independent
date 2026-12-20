import { FieldValue, type Transaction, type DocumentSnapshot } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { z } from "zod";
import { db, writeAudit } from "../accounts/provisioning";
import { permissionDenied } from "../../utils/errors";
import { parseInput } from "../../utils/validation";
import {
  failedPrecondition,
  isEditorOrAbove,
  isSuperAdmin,
  loadCmsCaller,
  loadContributorProfile,
  scopeMatches,
  type CmsCaller,
  type ContributorScope,
} from "./shared";

export const docId = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^/]+$/);
export const reasonSchema = z.string().trim().min(3).max(1000);
export type Doc = Record<string, unknown>;
export const stale = () => failedPrecondition("Revision changed. Reload before editing.");
export function versionOf(snap: DocumentSnapshot) {
  if ((snap.get("status") === "draft" || snap.get("working")) && snap.get("lastMutationId"))
    return String(snap.get("lastMutationId"));
  const t = snap.updateTime;
  return t ? t.seconds + "." + t.nanoseconds : "";
}
export function requireVersion(snap: DocumentSnapshot, expected?: string) {
  if (!expected || expected !== versionOf(snap)) throw stale();
}

export function covered(scopes: readonly ContributorScope[], row: Doc) {
  if (!row.subjectId && scopes.every((s) => s.subjectId != null)) return false;
  return scopeMatches(scopes, {
    id: String(row.curriculumId),
    boardId: String(row.boardId),
    grade: Number(row.grade),
    subjectId: typeof row.subjectId === "string" ? row.subjectId : null,
    subjectIds: [],
    streamId: null,
    status: null,
  });
}

export async function capabilities(caller: CmsCaller) {
  const profile =
    caller.role === "contributor" ? await loadContributorProfile(db(), caller.uid) : null;
  const approved = profile?.status === "approved";
  return {
    canAuthor: isEditorOrAbove(caller) || approved,
    canPublish:
      isSuperAdmin(caller) ||
      (caller.role === "editor" && caller.directPublishing === true) ||
      (approved && profile.directPublishing),
    scopes: approved ? profile.scopes : [],
    superAdmin: isSuperAdmin(caller),
  };
}
export const getPublishingAccess = onCall({ enforceAppCheck: false, cors: true }, async (req) => {
  return capabilities(await loadCmsCaller(req));
});

export const setPublishingAccess = onCall({ enforceAppCheck: false, cors: true }, async (req) => {
  const caller = await loadCmsCaller(req);
  if (!isSuperAdmin(caller))
    throw permissionDenied("Only Super Admin can grant publishing access.");
  const { uid, enabled } = parseInput(
    z.object({ uid: docId, enabled: z.boolean() }).strict(),
    req.data,
  );
  const store = db();
  return store.runTransaction(async (tx) => {
    const user = await tx.get(store.doc("users/" + uid));
    const role = user.get("role");
    if (!["editor", "contributor"].includes(role)) throw permissionDenied("Ineligible role.");
    const target = role === "editor" ? user : await tx.get(store.doc("contributorProfiles/" + uid));
    if (
      !target.exists ||
      (enabled &&
        (user.get("accountStatus") !== "active" ||
          (role === "contributor" && target.get("status") !== "approved")))
    )
      throw failedPrecondition("Active approved access required.");
    tx.update(target.ref, { directPublishing: enabled, updatedAt: FieldValue.serverTimestamp() });
    await writeAudit(tx, {
      actorUid: caller.uid,
      subjectUid: uid,
      action: enabled ? "publishing_granted" : "publishing_revoked",
      source: role,
    });
    return { enabled };
  });
});

// Repeat mutable grants and scope reads inside writes so revocation races cannot win.
export async function authorizeWrite(
  tx: Transaction,
  caller: CmsCaller,
  row: Doc,
  publish = false,
  removal = false,
) {
  const store = db();
  const user = await tx.get(store.doc("users/" + caller.uid));
  if (user.get("accountStatus") !== "active" || user.get("role") !== caller.role)
    throw permissionDenied("Access changed.");
  const owner = row.contributorUid ?? row.createdBy;
  if (!isEditorOrAbove(caller) && (caller.role !== "contributor" || owner !== caller.uid))
    throw permissionDenied("Content author access required.");
  if (publish && caller.role === "editor" && user.get("directPublishing") !== true)
    throw permissionDenied("Publishing permission required.");
  if (removal && isSuperAdmin(caller)) return;
  const curriculum = await tx.get(store.doc("curricula/" + docId.parse(row.curriculumId)));
  if (!curriculum.exists || (!removal && curriculum.get("status") === "archived"))
    throw failedPrecondition("Curriculum unavailable.");
  const subjectIds = curriculum.get("subjectIds") ?? [];
  const subject =
    row.subjectId ??
    curriculum.get("subjectId") ??
    (subjectIds.length === 1 ? subjectIds[0] : null);
  if (
    (curriculum.get("subjectId") && subject !== curriculum.get("subjectId")) ||
    (subjectIds.length && !subjectIds.includes(subject)) ||
    (subject && !subjectIds.length && !curriculum.get("subjectId")) ||
    (row.boardId && row.boardId !== curriculum.get("boardId")) ||
    (row.grade && row.grade !== curriculum.get("grade"))
  )
    throw failedPrecondition("Subject outside this curriculum.");
  if (caller.role === "contributor") {
    const profile = await tx.get(store.doc("contributorProfiles/" + caller.uid));
    if (
      profile.get("status") !== "approved" ||
      !covered(profile.get("scopes") ?? [], {
        ...row,
        subjectId: subject,
        boardId: curriculum.get("boardId"),
        grade: curriculum.get("grade"),
      }) ||
      (publish && profile.get("directPublishing") !== true)
    )
      throw permissionDenied("Contributor permission or scope required.");
  }
  if (removal) return;
  if (row.chapterId) {
    const chapter = await tx.get(store.doc("chapters/" + docId.parse(row.chapterId)));
    if (
      !chapter.exists ||
      chapter.get("curriculumId") !== row.curriculumId ||
      chapter.get("status") === "archived" ||
      (chapter.get("subjectId") && chapter.get("subjectId") !== subject)
    )
      throw failedPrecondition("Chapter does not belong to this subject.");
  }
  if (row.topicId) {
    const topic = await tx.get(store.doc("topics/" + docId.parse(row.topicId)));
    if (
      !topic.exists ||
      !row.chapterId ||
      topic.get("chapterId") !== row.chapterId ||
      topic.get("status") === "archived"
    )
      throw failedPrecondition("Topic does not belong to this chapter.");
  }
}
export async function recordAction(
  tx: Transaction,
  caller: CmsCaller,
  action: string,
  row: Doc,
  reason: string | null = null,
  extra: Doc = {},
) {
  const revisionId = String(row.revisionId);
  await writeAudit(tx, {
    actorUid: caller.uid,
    subjectUid: row.contributorUid ?? row.createdBy ?? caller.uid,
    source: "revision:" + revisionId,
    contentId: row.contentId,
    revisionId,
    action,
    reason,
    ...extra,
  });
}
export function effectiveStatus(row: Doc, liveId: unknown, control: Doc) {
  if (row.status !== "published" && row.status !== "unpublished") return String(row.status);
  if (row.revisionId === liveId) return "published";
  return control.archivedRevisionId === row.revisionId ? "archived" : "unpublished";
}
export function decodedBlocks(raw: unknown) {
  return Array.isArray(raw)
    ? raw.map((b: Doc) =>
        Array.isArray(b.rows)
          ? { ...b, rows: b.rows.map((r) => (Array.isArray(r) ? r : r.cells)) }
          : b,
      )
    : [];
}
