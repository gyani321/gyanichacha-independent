import { createHash } from "node:crypto";
import { FieldPath, FieldValue, type Transaction } from "firebase-admin/firestore";
import { onCall, type CallableRequest } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied, notFound } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import { hasPermission } from "../admin/permissions";
import { assertQuestionIntegrity } from "../cms/content";
import {
  authorizeWrite,
  capabilities,
  covered,
  docId,
  reasonSchema,
  recordAction,
  requireVersion,
  stale,
  versionOf,
  type Doc,
} from "../cms/publishing";
import {
  failedPrecondition,
  isoOf,
  loadCmsCaller,
  isSuperAdmin,
  loadCurriculumRef,
} from "../cms/shared";

const opts = { enforceAppCheck: false, cors: true };
const id = docId.max(200);
const question = z
  .object({ contentId: docId, revisionId: docId, marks: z.number().positive().max(100).optional() })
  .strict();
const definition = z.object({
  titleEn: z.string().trim().min(1).max(200),
  titleHi: z.string().trim().max(200).nullish(),
  kind: z.enum(["practice", "chapter_test", "subject_test"]),
  curriculumId: id,
  subjectId: id,
  chapterId: id.nullish(),
  topicId: id.nullish(),
  streamId: id.nullish(),
  language: z.string().trim().min(2).max(20).nullish(),
  questions: z.array(question).max(50),
  passPercent: z.number().min(0).max(100).default(60),
  timeLimitSec: z.number().int().positive().max(86400).nullish(),
  maxAttempts: z.number().int().positive().max(20).nullish(),
  negativePerWrong: z.number().min(0).max(10).default(0),
  resultsMode: z.enum(["full", "score_only"]).default("full"),
  bonusOnly: z.boolean().default(false),
  changeSummary: z.string().trim().max(500).nullish(),
});
type Definition = z.infer<typeof definition>;
function normalized(d: Definition) {
  return {
    ...d,
    titleHi: d.titleHi ?? null,
    chapterId: d.chapterId ?? null,
    topicId: d.topicId ?? null,
    streamId: d.streamId ?? null,
    language: d.language ?? null,
    timeLimitSec: d.timeLimitSec ?? null,
    maxAttempts: d.maxAttempts ?? null,
    changeSummary: d.changeSummary ?? null,
  };
}

// A withdrawn or replaced question invalidates the offer for new attempts.
// Batch only distinct pointers for the eligible rows. The actual start also checks
// the full revision and private key transactionally. Never read keys for a list.
export async function deliverableAssessments(candidates: readonly { id: string; data: Doc }[]) {
  const checks = new Map<string, Definition["questions"]>();
  const refs = new Set<string>();
  const schema = z.array(question).min(1).max(50);
  for (const { id, data } of candidates) {
    if (data.hold || data.status !== "published") continue;
    const result = schema.safeParse(data.questions);
    if (!result.success) continue;
    checks.set(id, result.data);
    for (const q of result.data) refs.add(q.contentId);
  }
  const active = new Map<string, string>();
  const ids = [...refs];
  const store = db();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = await store.getAll(
      ...ids.slice(i, i + 200).map((id) => store.doc("publishedContent/" + id)),
      { fieldMask: ["revisionId", "type"] },
    );
    for (const doc of batch)
      if (doc.get("type") === "question") active.set(doc.id, doc.get("revisionId"));
  }
  return new Set(
    [...checks]
      .filter(([, qs]) => qs.every((q) => active.get(q.contentId) === q.revisionId))
      .map(([id]) => id),
  );
}

export async function resolveQuestions(tx: Transaction, refs: Definition["questions"], scope: Doc) {
  if (
    !refs.length ||
    refs.length > 50 ||
    new Set(refs.map((q) => q.contentId)).size !== refs.length
  )
    throw failedPrecondition("Select distinct published questions.");
  const store = db();
  const revs = await tx.getAll(...refs.map((q) => store.doc("contentRevisions/" + q.revisionId)));
  const live = await tx.getAll(...refs.map((q) => store.doc("publishedContent/" + q.contentId)));
  const keys = await tx.getAll(...refs.map((q) => store.doc("questionKeys/" + q.revisionId)));
  return refs.map((q, i) => {
    const row = revs[i]?.data();
    if (
      !row ||
      row.status !== "published" ||
      row.revisionId !== q.revisionId ||
      row.contentId !== q.contentId ||
      row.curriculumId !== scope.curriculumId ||
      row.subjectId !== scope.subjectId ||
      live[i]?.get("revisionId") !== q.revisionId ||
      live[i]?.get("type") !== "question"
    )
      throw failedPrecondition(
        "Select current published questions in this curriculum and subject.",
      );
    assertQuestionIntegrity(row, keys[i]?.data(), q.revisionId);
    const marks = q.marks ?? row.suggestedMarks ?? 1;
    if (!Number.isFinite(marks) || marks <= 0 || marks > 100)
      throw failedPrecondition("Check question marks.");
    return { ...q, marks, revision: row };
  });
}
async function validated(tx: Transaction, d: Definition) {
  if (d.titleEn.length < 3) throw failedPrecondition("Assessment title is incomplete.");
  const qs = await resolveQuestions(tx, d.questions, d);
  return {
    ...normalized(d),
    questions: qs.map(({ contentId, revisionId, marks }) => ({ contentId, revisionId, marks })),
    maxMarks: qs.reduce((n, q) => n + q.marks, 0),
  };
}
export function gradingRules(row: Doc) {
  return {
    negativePerWrong: row.negativePerWrong ?? 0,
    passPercent: row.passPercent ?? 60,
    resultsMode: row.resultsMode ?? "score_only",
  };
}
export function attemptRules(attempt: Doc, assessment: Doc) {
  return (attempt.gradingRules ?? assessment.initialRules ?? gradingRules(assessment)) as Doc;
}
function rid(id: string, n: number) {
  return id + "-r" + n;
}
function revisionRow(id: string, row: Doc, n: number) {
  return { contentId: id, revisionId: rid(id, n), createdBy: row.createdBy };
}
export const createAssessment = onCall(opts, async (req) => {
  const caller = await loadCmsCaller(req);
  const input = parseInput(
    definition
      .extend({ requestId: z.string().uuid().optional(), draftOnly: z.boolean().optional() })
      .strict(),
    req.data,
  );
  if (input.bonusOnly && !isSuperAdmin(caller))
    throw permissionDenied("Only Super Admin configures bonus access.");
  const curriculum = await loadCurriculumRef(db(), input.curriculumId);
  if (input.streamId && input.streamId !== curriculum.streamId)
    throw failedPrecondition("Stream outside this curriculum.");
  const d = normalized(definition.parse({ ...input, streamId: curriculum.streamId }));
  const digest = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const ref = input.requestId
    ? db().doc(
        "assessments/" +
          createHash("sha256")
            .update(caller.uid + ":" + input.requestId)
            .digest("hex")
            .slice(0, 32),
      )
    : db().collection("assessments").doc();
  const now = FieldValue.serverTimestamp();
  return db().runTransaction(async (tx) => {
    const prior = await tx.get(ref);
    const row = {
      ...d,
      grade: curriculum.grade,
      boardId: curriculum.boardId,
      createdBy: caller.uid,
      editedBy: caller.uid,
      status: "draft",
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
      revisionNumber: 0,
      creationDigest: digest,
      lastMutationId: input.requestId ?? null,
    };
    await authorizeWrite(tx, caller, row);
    if (prior.exists) {
      if (
        prior.get("creationDigest") !== digest ||
        prior.get("createdBy") !== caller.uid ||
        prior.get("status") !== "draft" ||
        prior.get("lastMutationId") !== input.requestId
      )
        throw stale();
      return { assessmentId: ref.id, version: input.requestId };
    }
    const safe = input.draftOnly ? {} : await validated(tx, d);
    tx.create(ref, { ...row, ...safe });
    await recordAction(tx, caller, "assessment_created", revisionRow(ref.id, row, 1));
    return { assessmentId: ref.id, version: input.requestId };
  });
});

const operations = z
  .object({
    assessmentId: id,
    operation: z.enum(["save", "publish", "archive", "restore", "unpublish", "discard", "release"]),
    expectedVersion: z.string().min(1).max(100).optional(),
    mutationId: z.string().uuid().optional(),
    draft: definition.strict().optional(),
    reason: reasonSchema.optional(),
    revisionNumber: z.number().int().positive().optional(),
  })
  .strict();

async function change(req: CallableRequest, preset?: "publish" | "archive") {
  const caller = await loadCmsCaller(req);
  const rights = await capabilities(caller);
  if (!rights.canAuthor || (preset === "publish" && !rights.canPublish)) throw permissionDenied();
  const input = parseInput(operations, preset ? { ...req.data, operation: preset } : req.data);
  const { operation, reason, assessmentId } = input;
  const store = db(),
    ref = store.doc("assessments/" + assessmentId);
  return store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Assessment");
    const row = snap.data()!;
    const live = row.status === "published";
    await authorizeWrite(
      tx,
      caller,
      row,
      operation === "publish" || operation === "unpublish" || (operation === "archive" && live),
      ["archive", "unpublish", "release"].includes(operation),
    );
    const n = Number(row.revisionNumber ?? (row.status === "draft" ? 0 : 1));
    const versions = store.collection("assessmentRevisions");
    const current = n ? await tx.get(versions.doc(rid(assessmentId, n))) : null;
    const now = FieldValue.serverTimestamp();
    const d = normalized(parseInput(definition, row.working ?? row));
    const patch: Doc = { updatedAt: now, lastMutationId: null };
    let affected = n;
    if (
      operation === "save" &&
      input.mutationId &&
      row.lastMutationId === input.mutationId &&
      row.editedBy === caller.uid
    ) {
      if (
        row.editDigest !==
        createHash("sha256")
          .update(JSON.stringify(input.draft ?? {}))
          .digest("hex")
      )
        throw stale();
      return { status: row.status, version: versionOf(snap) };
    }
    if (!preset || input.expectedVersion || row.working)
      requireVersion(snap, input.expectedVersion);
    switch (operation) {
      case "save": {
        const draft = input.draft;
        if (!draft || !input.mutationId || row.status === "archived") throw stale();
        if (
          draft.curriculumId !== row.curriculumId ||
          draft.subjectId !== row.subjectId ||
          (draft.streamId != null && draft.streamId !== (row.streamId ?? null)) ||
          draft.bonusOnly !== (row.bonusOnly === true)
        )
          throw failedPrecondition(
            "Keep the existing assessment identity and access classification.",
          );
        await authorizeWrite(tx, caller, { ...row, ...draft });
        affected = n + 1;
        patch.working = normalized({ ...draft, streamId: row.streamId ?? null });
        patch.draftCreatedAt = row.draftCreatedAt ?? now;
        patch.editedBy = caller.uid;
        patch.editDigest = createHash("sha256").update(JSON.stringify(draft)).digest("hex");
        patch.lastMutationId = input.mutationId;
        break;
      }
      case "publish": {
        if (row.hold || row.status === "archived" || (!row.working && n > 0))
          throw failedPrecondition("Restore or save a draft and clear any hold first.");
        await authorizeWrite(tx, caller, { ...row, ...d }, true);
        const data = await validated(tx, d);
        affected = n + 1;
        const publication = {
          ...data,
          ...revisionRow(assessmentId, row, affected),
          revisionNumber: affected,
          editedBy: row.editedBy ?? row.createdBy,
          publishedBy: caller.uid,
          publishedAt: now,
          publicationMethod: "direct",
          status: "published",
        };
        tx.create(versions.doc(publication.revisionId), {
          ...publication,
          createdAt: row.draftCreatedAt ?? row.createdAt ?? now,
        });
        Object.assign(patch, publication, {
          working: null,
          draftCreatedAt: null,
          initialRules: row.initialRules ?? gradingRules(n ? row : publication),
        });
        break;
      }
      case "discard":
        if (!live || !row.working) throw stale();
        affected = n + 1;
        patch.working = null;
        patch.draftCreatedAt = null;
        patch.editedBy = current?.get("editedBy") ?? row.createdBy;
        break;
      case "restore": {
        if (row.working && (row.status !== "archived" || input.revisionNumber)) throw stale();
        const previous = input.revisionNumber
          ? await tx.get(versions.doc(rid(assessmentId, input.revisionNumber)))
          : null;
        if (previous && !previous.exists) throw notFound("Assessment revision");
        if (
          previous &&
          (previous.get("contentId") !== assessmentId ||
            previous.get("subjectId") !== row.subjectId ||
            previous.get("curriculumId") !== row.curriculumId ||
            !!previous.get("bonusOnly") !== !!row.bonusOnly)
        )
          throw failedPrecondition(
            "Keep the existing assessment identity and access classification.",
          );
        if (row.status !== "archived" && row.status !== "unpublished" && !previous) throw stale();
        patch.working = previous ? normalized(parseInput(definition, previous.data())) : d;
        patch.draftCreatedAt = now;
        patch.editedBy = caller.uid;
        patch.status = live ? "published" : "draft";
        affected = n + 1;
        break;
      }
      case "release":
        if (!row.hold || !isSuperAdmin(caller) || !reason) throw permissionDenied();
        patch.hold = false;
        break;
      case "unpublish":
      case "archive":
        if (!reason || row.status === "archived" || (!live && operation === "unpublish"))
          throw failedPrecondition("Removal reason required.");
        patch.status = operation === "archive" ? "archived" : "unpublished";
        if (isSuperAdmin(caller) && caller.uid !== row.createdBy) patch.hold = true;
        break;
    }
    // Preserve legacy definitions before any further edits, without a backfill.
    if (current && !current.exists) {
      tx.create(current.ref, {
        ...normalized(parseInput(definition, row)),
        ...revisionRow(assessmentId, row, n),
        revisionNumber: n,
        publishedBy: row.publishedBy ?? null,
        publishedAt: row.publishedAt ?? null,
        createdAt: row.createdAt ?? now,
        editedBy: row.createdBy,
        status: "published",
      });
    }
    tx.update(ref, patch);
    await recordAction(
      tx,
      caller,
      "assessment_" + operation,
      revisionRow(assessmentId, row, affected || 1),
      reason ?? null,
      operation === "publish" ? { method: "direct" } : {},
    );
    return { status: patch.status ?? row.status, version: patch.lastMutationId ?? null };
  });
}
export const publishAssessment = onCall(opts, (req) => change(req, "publish"));
export const archiveAssessment = onCall(opts, (req) => change(req, "archive"));
export const manageAssessment = onCall(opts, (req) => change(req));

export const listAdminAssessments = onCall(opts, async (req) => {
  const caller = await loadCmsCaller(req);
  if (!hasPermission(caller.role, "content.read")) throw permissionDenied();
  const input = parseInput(
    z
      .object({
        assessmentId: id.optional(),
        status: z.enum(["draft", "published", "unpublished", "archived"]).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        cursor: id.optional(),
      })
      .strict(),
    req.data ?? {},
  );
  const access = await capabilities(caller);
  const store = db();
  let query: FirebaseFirestore.Query = store.collection("assessments");
  if (caller.role === "contributor") query = query.where("createdBy", "==", caller.uid);
  if (input.status) query = query.where("status", "==", input.status);
  if (input.cursor) query = query.orderBy(FieldPath.documentId()).startAfter(input.cursor);
  const limit = input.limit ?? 50;
  const docs = input.assessmentId
    ? [await store.doc("assessments/" + input.assessmentId).get()]
    : (await query.limit(limit + 1).get()).docs;
  const items = docs.slice(0, limit).flatMap((snap) => {
    const row = snap.data();
    if (
      !row ||
      (caller.role === "contributor" &&
        (row.createdBy !== caller.uid || !covered(access.scopes, row)))
    )
      return [];
    const data = normalized(parseInput(definition, row));
    const working =
      row.working && access.canAuthor ? normalized(parseInput(definition, row.working)) : null;
    return [
      {
        ...data,
        id: snap.id,
        working,
        version: versionOf(snap),
        createdBy: row.createdBy,
        editedBy: row.editedBy ?? row.createdBy,
        revisionNumber: row.revisionNumber ?? (row.status === "draft" ? 0 : 1),
        revisionId: row.revisionId ?? (row.status === "draft" ? undefined : rid(snap.id, 1)),
        boardId: row.boardId,
        grade: row.grade,
        status: row.status,
        canAuthor: access.canAuthor,
        canPublish: access.canPublish && !row.hold,
        held: !!row.hold,
        canModerate: access.superAdmin,
        questionCount: data.questions.length,
        maxMarks: row.maxMarks ?? null,
        updatedAt: isoOf(row.updatedAt),
        publishedAt: isoOf(row.publishedAt),
        createdAt: isoOf(row.createdAt),
      },
    ];
  });
  const versions =
    input.assessmentId && items.length
      ? await store
          .collection("assessmentRevisions")
          .where("contentId", "==", input.assessmentId)
          .get()
      : null;
  const history =
    versions?.docs
      .sort((a, b) => b.get("revisionNumber") - a.get("revisionNumber"))
      .map((d) => ({
        ...d.data(),
        createdAt: isoOf(d.get("createdAt")),
        publishedAt: isoOf(d.get("publishedAt")),
      })) ?? [];
  const events =
    input.assessmentId && items.length && access.superAdmin
      ? await store.collection("auditLogs").where("contentId", "==", input.assessmentId).get()
      : null;
  return {
    items,
    history,
    events:
      events?.docs
        .sort((a, b) =>
          String(isoOf(b.get("createdAt"))).localeCompare(String(isoOf(a.get("createdAt")))),
        )
        .map((d) => ({
          revisionId: d.get("revisionId") ?? null,
          action: d.get("action"),
          actorUid: d.get("actorUid"),
          at: isoOf(d.get("createdAt")),
          reason: d.get("reason") ?? null,
        })) ?? [],
    nextCursor: docs.length > limit ? docs[limit - 1]?.id : null,
  };
});
