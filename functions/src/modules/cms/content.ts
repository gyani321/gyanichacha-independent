import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import {
  alreadyExists,
  assertCanAuthorInCurriculum,
  assertParentChainValid,
  auditInTx,
  failedPrecondition,
  isoOf,
  isEditorOrAbove,
  isSuperAdmin,
  loadCmsCaller,
  loadCurriculumRef,
  notify,
  stripNullValues,
  type CmsCaller,
} from "./shared";
import { assertAssetUsable, ASSET_LIMITS } from "./assets";
import { CONTENT_TYPES, canTransition, isEditable, type RevisionStatus } from "./workflow";
import {
  normalizeStatementForHash,
  parseYouTubeVideoId,
  validateQuestion,
  QUESTION_TYPES,
} from "./validate";

/**
 * Unified CMS content revisions (Phases 5D–5F + 5G core). One identity
 * (`contentId`) with immutable versioned revisions. Question answer keys
 * live in the separate `questionKeys` collection and are never stored on
 * the revision document. All reads are scoped callables — students/parents
 * never reach this module.
 */

const blockSchema = z.object({
  type: z.enum(["heading", "paragraph", "list", "quote", "code", "math", "table", "link"]),
  text: z.string().trim().max(5000).optional(),
  level: z.number().int().min(2).max(3).optional(),
  items: z.array(z.string().trim().min(1).max(1000)).max(50).optional(),
  rows: z
    .array(z.array(z.string().trim().max(500)).max(6))
    .max(20)
    .optional(),
  href: z.string().trim().max(1000).optional(),
});

const optionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  labelEn: z.string().trim().min(1).max(500),
  labelHi: z.string().trim().max(500).optional(),
});

const contentInput = z.object({
  type: z.enum(CONTENT_TYPES),
  requestId: z.string().uuid().optional(),
  subjectId: z.string().trim().min(1).max(200).optional(),
  curriculumId: z.string().trim().min(1).max(200),
  chapterId: z.string().trim().min(1).max(300).nullable().optional(),
  topicId: z.string().trim().min(1).max(300).nullable().optional(),
  titleEn: z.string().trim().min(1).max(300),
  titleHi: z.string().trim().max(300).optional(),
  descriptionEn: z.string().trim().max(2000).optional(),
  descriptionHi: z.string().trim().max(2000).optional(),
  language: z.string().trim().min(2).max(8),
  difficulty: z.enum(["foundation", "intermediate", "advanced"]).nullable().optional(),
  ownershipDeclaration: z.string().trim().min(10).max(1000),
  supersedesRevisionId: z.string().trim().min(1).max(300).optional(),
  // video
  videoSourceType: z.enum(["upload", "external"]).optional(),
  assetId: z.string().trim().min(1).max(200).nullable().optional(),
  externalUrl: z.string().trim().max(1000).nullable().optional(),
  durationSec: z.number().int().min(0).max(86400).nullable().optional(),
  // note/resource/lesson
  resourceKind: z
    .enum(["pdf", "image", "worksheet", "diagram", "revision_notes", "formula_sheet", "summary"])
    .nullable()
    .optional(),
  blocks: z.array(blockSchema).max(200).optional(),
  imageAssetIds: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  readingMinutes: z.number().int().min(0).max(100000).nullable().optional(),
  // question
  questionType: z.enum(QUESTION_TYPES).optional(),
  statementEn: z.string().trim().max(5000).optional(),
  statementHi: z.string().trim().max(5000).optional(),
  options: z.array(optionSchema).max(12).optional(),
  correctOptionIds: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  correctBoolean: z.boolean().optional(),
  acceptedNumeric: z.number().finite().optional(),
  tolerance: z.number().finite().min(0).optional(),
  acceptedAnswers: z.array(z.string().trim().min(1).max(500)).max(20).optional(),
  modelAnswer: z.string().trim().max(10000).optional(),
  explanationEn: z.string().trim().max(5000).optional(),
  explanationHi: z.string().trim().max(5000).optional(),
  solutionStepsEn: z.array(z.string().trim().min(1).max(2000)).max(30).optional(),
  suggestedMarks: z.number().finite().min(0).max(1000).optional(),
  suggestedMinutes: z.number().int().min(0).max(10000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  // question set
  questionItems: z
    .array(
      z.object({
        questionRevisionId: z.string().trim().min(1).max(300),
        marksOverride: z.number().finite().min(0).max(1000).optional(),
      }),
    )
    .max(200)
    .optional(),
});

type ContentInput = z.infer<typeof contentInput>;

function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug.length > 0 ? slug : "item";
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function validateTypePayload(
  caller: CmsCaller,
  input: ContentInput,
): Promise<{
  payload: Record<string, unknown>;
  keyData: Record<string, unknown> | null;
  marksTotal?: number;
}> {
  const payload: Record<string, unknown> = {};
  let keyData: Record<string, unknown> | null = null;

  if (input.type === "video") {
    if (input.videoSourceType === "upload") {
      if (!input.assetId) throw failedPrecondition("Uploaded videos need an assetId.");
      await assertAssetUsable(input.assetId, caller);
      payload.videoSourceType = "upload";
      payload.assetId = input.assetId;
      payload.externalVideoId = null;
    } else if (input.videoSourceType === "external") {
      const videoId = input.externalUrl ? parseYouTubeVideoId(input.externalUrl) : null;
      if (!videoId) {
        throw failedPrecondition(
          "Only valid YouTube video URLs are supported for external videos.",
        );
      }
      payload.videoSourceType = "external";
      payload.assetId = null;
      payload.externalVideoId = videoId;
    } else {
      throw failedPrecondition("Video content needs videoSourceType upload or external.");
    }
    payload.durationSec = input.durationSec ?? null;
  }

  if (input.type === "note" || input.type === "resource") {
    if (!input.resourceKind) throw failedPrecondition("Notes/resources need a resourceKind.");
    if (
      input.resourceKind === "pdf" ||
      input.resourceKind === "image" ||
      input.resourceKind === "worksheet" ||
      input.resourceKind === "diagram"
    ) {
      if (!input.assetId) throw failedPrecondition("File-based resources need an assetId.");
      await assertAssetUsable(input.assetId, caller);
    }
    payload.resourceKind = input.resourceKind;
    payload.assetId = input.assetId ?? null;
    payload.readingMinutes = input.readingMinutes ?? null;
  }

  if (input.type === "lesson") {
    if (!input.blocks || input.blocks.length === 0) {
      throw failedPrecondition("Lessons need at least one content block.");
    }
    for (const block of input.blocks) {
      if (block.type === "link") {
        if (!block.href || !/^https?:\/\//i.test(block.href)) {
          throw failedPrecondition("Lesson links must be http(s) URLs.");
        }
      } else if (block.type === "list") {
        if (!block.items || block.items.length === 0)
          throw failedPrecondition("List blocks need items.");
      } else if (block.type === "table") {
        if (!block.rows || block.rows.length === 0)
          throw failedPrecondition("Table blocks need rows.");
      } else if (!block.text) {
        throw failedPrecondition(`${block.type} blocks need text.`);
      }
    }
    for (const assetId of input.imageAssetIds ?? []) {
      await assertAssetUsable(assetId, caller);
    }
    payload.blocks = input.blocks;
    payload.imageAssetIds = input.imageAssetIds ?? [];
    payload.readingMinutes = input.readingMinutes ?? null;
  }

  if (input.type === "question") {
    if (!input.questionType || !input.statementEn) {
      throw failedPrecondition("Questions need a questionType and statementEn.");
    }
    const errors = validateQuestion({
      type: input.questionType,
      statementEn: input.statementEn,
      options: input.options ?? [],
      correctOptionIds: input.correctOptionIds ?? [],
      correctBoolean: input.correctBoolean,
      acceptedNumeric: input.acceptedNumeric,
      tolerance: input.tolerance,
      acceptedAnswers: input.acceptedAnswers ?? [],
      modelAnswer: input.modelAnswer,
      suggestedMarks: input.suggestedMarks ?? 1,
    });
    if (errors.length > 0) {
      throw new HttpsError("invalid-argument", errors.join(" "));
    }
    payload.questionType = input.questionType;
    payload.statementEn = input.statementEn;
    payload.statementHi = input.statementHi ?? null;
    payload.options = input.options ?? [];
    payload.explanationEn = input.explanationEn ?? null;
    payload.explanationHi = input.explanationHi ?? null;
    payload.solutionStepsEn = input.solutionStepsEn ?? [];
    payload.suggestedMarks = input.suggestedMarks ?? 1;
    payload.suggestedMinutes = input.suggestedMinutes ?? null;
    payload.tags = input.tags ?? [];
    payload.statementHash = sha256(normalizeStatementForHash(input.statementEn));
    keyData = {
      correctOptionIds: input.correctOptionIds ?? [],
      correctBoolean: input.correctBoolean ?? null,
      acceptedNumeric: input.acceptedNumeric ?? null,
      tolerance: input.tolerance ?? null,
      acceptedAnswers: input.acceptedAnswers ?? [],
      modelAnswer: input.modelAnswer ?? null,
    };
  }

  if (input.type === "question_set") {
    const items = input.questionItems ?? [];
    if (items.length === 0) throw failedPrecondition("Question sets need at least one question.");
    let total = 0;
    const enriched: Record<string, unknown>[] = [];
    for (const item of items) {
      const snap = await db().doc(`contentRevisions/${item.questionRevisionId}`).get();
      if (!snap.exists) {
        throw failedPrecondition(`Question revision ${item.questionRevisionId} was not found.`);
      }
      const q = snap.data() as Record<string, unknown>;
      if (
        q.curriculumId !== input.curriculumId ||
        (input.subjectId && q.subjectId && input.subjectId !== q.subjectId)
      )
        throw failedPrecondition("Question outside the selected academic context.");
      if (q.type !== "question") {
        throw failedPrecondition(`Revision ${item.questionRevisionId} is not a question.`);
      }
      if (!["approved", "published"].includes(String(q.status))) {
        throw failedPrecondition(
          "Question sets may only reference approved or published questions.",
        );
      }
      const marks =
        item.marksOverride ?? (typeof q.suggestedMarks === "number" ? q.suggestedMarks : 1);
      total += marks;
      enriched.push({ questionRevisionId: item.questionRevisionId, marks });
    }
    payload.questionItems = enriched;
    payload.marksTotal = total;
    return { payload, keyData, marksTotal: total };
  }

  return { payload, keyData };
}

type Context = Pick<ContentInput, "curriculumId" | "chapterId" | "topicId" | "subjectId">;
async function authorizeContext(caller: CmsCaller, input: Context) {
  const store = db();
  const curriculum = await loadCurriculumRef(store, input.curriculumId);
  await assertParentChainValid(store, curriculum, input.chapterId ?? null, input.topicId ?? null);
  const chapterSubject = input.chapterId
    ? (await store.doc("chapters/" + input.chapterId).get()).get("subjectId")
    : null;
  if (chapterSubject && input.subjectId && chapterSubject !== input.subjectId)
    throw failedPrecondition("Chapter does not belong to this subject.");
  const subject =
    chapterSubject ??
    input.subjectId ??
    curriculum.subjectId ??
    (curriculum.subjectIds.length === 1 ? curriculum.subjectIds[0] : null);
  if (subject && curriculum.subjectId && subject !== curriculum.subjectId)
    throw failedPrecondition("Subject outside this curriculum.");
  if (subject && curriculum.subjectIds.length && !curriculum.subjectIds.includes(subject))
    throw failedPrecondition("Subject outside this curriculum.");
  if (input.subjectId && !chapterSubject && !curriculum.subjectId && !curriculum.subjectIds.length)
    throw failedPrecondition("Subject outside this curriculum.");
  if (!subject && caller.role === "contributor" && curriculum.subjectIds.length > 1)
    throw failedPrecondition("Choose a subject or chapter.");
  await assertCanAuthorInCurriculum(caller, curriculum, subject);
  return subject as string | null;
}

async function authorizeSource(caller: CmsCaller, data: Record<string, unknown>) {
  if (data.contributorUid !== caller.uid && !isEditorOrAbove(caller))
    throw permissionDenied("Not authorized to modify this revision.");
  return authorizeContext(caller, data as Context);
}

async function checkQuestion(
  tx: FirebaseFirestore.Transaction,
  curriculumId: string,
  hash: unknown,
  exceptContent?: string,
) {
  if (!hash) return;
  // Equality-only to avoid a composite inequality index. Archived copies do not reserve a statement.
  const matches = await tx.get(
    db()
      .collection("contentRevisions")
      .where("statementHash", "==", hash)
      .where("curriculumId", "==", curriculumId)
      .limit(201),
  );
  if (
    matches.docs.some((d) => d.get("status") !== "archived" && d.get("contentId") !== exceptContent)
  )
    throw alreadyExists("An identical question in this curriculum");
  if (matches.size > 200)
    throw failedPrecondition("Too many matching revisions. Review the question history.");
}

export async function createRevisionInternal(
  caller: CmsCaller,
  rawInput: unknown,
): Promise<{ revisionId: string; contentId: string; revisionNumber: number }> {
  const input = parseInput(contentInput, stripNullValues(rawInput));
  const store = db();
  const curriculum = await loadCurriculumRef(store, input.curriculumId);

  const subjectHint = await authorizeContext(caller, input);
  const { payload, keyData } = await validateTypePayload(caller, {
    ...input,
    subjectId: subjectHint ?? undefined,
  });

  let contentId: string;
  let revisionNumber = 1;
  let supersedesRevisionId: string | null = null;

  if (input.supersedesRevisionId) {
    const prevSnap = await store.doc(`contentRevisions/${input.supersedesRevisionId}`).get();
    if (!prevSnap.exists) throw new HttpsError("not-found", "Superseded revision was not found.");
    const prev = prevSnap.data() as Record<string, unknown>;
    if (prev.type !== input.type) {
      throw failedPrecondition("A new revision must keep the same content type.");
    }
    await authorizeSource(caller, prev);
    if (prev.curriculumId !== input.curriculumId)
      throw failedPrecondition("A revision must keep its curriculum.");
    const isOwner = prev.contributorUid === caller.uid;
    if (!isOwner && !isEditorOrAbove(caller)) {
      throw permissionDenied("You cannot revise another contributor's content.");
    }
    // Phase 6 (Module 6K): starting a working draft that supersedes a
    // published revision is allowed — the published revision itself stays
    // immutable and student-visible until the new revision completes
    // review and is published (publish supersedes it transactionally).
    if (!["changes_requested", "rejected", "draft", "published"].includes(String(prev.status))) {
      throw failedPrecondition(
        "Only draft, changes-requested, rejected or published revisions can be revised; submitted/approved revisions are immutable.",
      );
    }
    contentId = String(prev.contentId);
    supersedesRevisionId = input.supersedesRevisionId;
    const siblings = await store
      .collection("contentRevisions")
      .where("contentId", "==", contentId)
      .limit(50)
      .get();
    revisionNumber =
      siblings.docs.reduce((max, d) => {
        const n = (d.data() as Record<string, unknown>).revisionNumber;
        return typeof n === "number" ? Math.max(max, n) : max;
      }, 0) + 1;
  } else {
    const base = `${input.type}-${slugify(input.titleEn)}`;
    contentId = base;
    // Ensure contentId uniqueness per creator+type+slug (tx-checked below).
    if (input.requestId)
      contentId = input.type + "-" + sha256(caller.uid + ":" + input.requestId).slice(0, 32);
    else
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
        const existing = await store
          .collection("contentRevisions")
          .where("contentId", "==", candidate)
          .limit(1)
          .get();
        if (existing.empty) {
          contentId = candidate;
          break;
        }
        contentId = candidate;
      }
  }

  const revisionId = `${contentId}-r${revisionNumber}`;
  const ref = store.doc(`contentRevisions/${revisionId}`);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) {
      if (
        input.requestId &&
        !supersedesRevisionId &&
        existing.get("contributorUid") === caller.uid &&
        existing.get("creationDigest") === sha256(JSON.stringify(input))
      )
        return;
      throw alreadyExists("Revision");
    }
    if (supersedesRevisionId) {
      const prior = await tx.get(store.doc("contentRevisions/" + supersedesRevisionId));
      if (!["draft", "changes_requested", "rejected", "published"].includes(prior.get("status")))
        throw failedPrecondition("Stale revision.");
    }
    await checkQuestion(
      tx,
      input.curriculumId,
      payload.statementHash,
      supersedesRevisionId ? contentId : undefined,
    );
    tx.set(ref, {
      contentId,
      revisionId,
      revisionNumber,
      supersedesRevisionId,
      type: input.type,
      curriculumId: input.curriculumId,
      chapterId: input.chapterId ?? null,
      topicId: input.topicId ?? null,
      boardId: curriculum.boardId,
      grade: curriculum.grade,
      subjectId: subjectHint,
      creationDigest: input.requestId ? sha256(JSON.stringify(input)) : null,
      titleEn: input.titleEn,
      titleHi: input.titleHi ?? null,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      language: input.language,
      difficulty: input.difficulty ?? null,
      ownershipDeclaration: input.ownershipDeclaration,
      contributorUid: caller.uid,
      authorUids: [caller.uid],
      status: "draft",
      reviewerUid: null,
      reviewComment: null,
      publishedAt: null,
      publishedBy: null,
      unpublishReason: null,
      ...payload,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (keyData) {
      tx.set(store.doc(`questionKeys/${revisionId}`), {
        revisionId,
        ...keyData,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    await auditInTx(
      tx,
      caller.uid,
      "content_revision_created",
      caller.uid,
      `revision:${revisionId}`,
    );
  });
  return { revisionId, contentId, revisionNumber };
}

export const createContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    return createRevisionInternal(caller, request.data ?? {});
  },
);

function projectRevision(id: string, d: Record<string, unknown>) {
  const { statementHash: _omit, creationDigest: _digest, authorUids: _authors, ...rest } = d;
  void _digest;
  void _authors;
  void _omit;
  return {
    ...rest,
    id,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
    publishedAt: isoOf(d.publishedAt),
  };
}

async function loadRevision(revisionId: string) {
  const snap = await db().doc(`contentRevisions/${revisionId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Content revision was not found.");
  return { id: snap.id, version: snap.updateTime!, data: snap.data() as Record<string, unknown> };
}

function assertRevisionReadable(caller: CmsCaller, data: Record<string, unknown>): void {
  const owner = data.contributorUid === caller.uid;
  if (owner || isEditorOrAbove(caller) || caller.role === "admin") return;
  if (
    caller.role === "reviewer" &&
    ["submitted", "under_review", "approved", "published"].includes(String(data.status))
  ) {
    return;
  }
  throw permissionDenied("This content is not available to your role.");
}

export const getContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(
      z.object({ revisionId: z.string().trim().min(1).max(300) }),
      request.data ?? {},
    );
    const { id, data } = await loadRevision(input.revisionId);
    assertRevisionReadable(caller, data);
    let answerKey: Record<string, unknown> | null = null;
    const canSeeKey =
      (data.contributorUid === caller.uid && caller.role === "contributor") ||
      isEditorOrAbove(caller) ||
      caller.role === "reviewer" ||
      isSuperAdmin(caller);
    if (canSeeKey && data.type === "question") {
      if (caller.role === "contributor") await authorizeSource(caller, data);
      const keySnap = await db().doc(`questionKeys/${id}`).get();
      answerKey = keySnap.exists ? (keySnap.data() as Record<string, unknown>) : null;
    }
    // Revision history for this content identity (authorized readers only).
    const historySnap = await db()
      .collection("contentRevisions")
      .where("contentId", "==", String(data.contentId))
      .limit(50)
      .get();
    const historyDocs = [...historySnap.docs].sort(
      (a, b) => Number(a.data().revisionNumber ?? 0) - Number(b.data().revisionNumber ?? 0),
    );
    return {
      revision: projectRevision(id, data),
      answerKey,
      history: historyDocs.map((d) => projectRevision(d.id, d.data() as Record<string, unknown>)),
    };
  },
);

export const updateContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(
      contentInput.partial().extend({
        revisionId: z.string().trim().min(1).max(300),
      }),
      stripNullValues(request.data ?? {}),
    );
    const store = db();
    const ref = store.doc(`contentRevisions/${input.revisionId}`);
    const { data, version } = await loadRevision(input.revisionId);
    if (!isEditable(String(data.status) as RevisionStatus)) {
      throw failedPrecondition("Submitted, approved and published revisions are immutable.");
    }
    const isOwner = data.contributorUid === caller.uid;
    if (!isOwner && !isEditorOrAbove(caller)) {
      throw permissionDenied("You may only edit your own draft content.");
    }
    await authorizeSource(caller, data);
    if (input.curriculumId && input.curriculumId !== data.curriculumId)
      throw failedPrecondition("A revision must keep its curriculum.");
    // Revalidate the merged payload through the same creation validators.
    const merged = {
      ...data,
      chapterId: data.chapterId ?? null,
      topicId: data.topicId ?? null,
      titleEn: data.titleEn,
      titleHi: data.titleHi ?? undefined,
      descriptionEn: data.descriptionEn ?? undefined,
      descriptionHi: data.descriptionHi ?? undefined,
      language: data.language,
      difficulty: data.difficulty ?? undefined,
      ownershipDeclaration: data.ownershipDeclaration,
      ...(data.type === "video"
        ? {
            videoSourceType: data.videoSourceType,
            assetId: data.assetId ?? undefined,
            externalUrl:
              data.videoSourceType === "external"
                ? `https://www.youtube.com/watch?v=${String(data.externalVideoId)}`
                : undefined,
            durationSec: data.durationSec ?? undefined,
          }
        : {}),
      ...(input.type === undefined && (data.type === "note" || data.type === "resource")
        ? { resourceKind: data.resourceKind, assetId: data.assetId ?? undefined }
        : {}),
      ...(data.type === "lesson" ? { blocks: data.blocks, imageAssetIds: data.imageAssetIds } : {}),
      ...input,
      // Identity fields always come from the stored revision, never client input.
      type: data.type,
      curriculumId: data.curriculumId,
    };
    const context = merged as ContentInput;
    if (request.data?.chapterId === null) context.chapterId = null;
    if (request.data?.topicId === null) context.topicId = null;
    if (context.chapterId !== data.chapterId && !input.subjectId) context.subjectId = undefined;
    const subject = await authorizeContext(caller, context);
    const { payload, keyData } = await validateTypePayload(caller, {
      ...context,
      subjectId: subject ?? undefined,
    });
    await store.runTransaction(async (tx) => {
      if (!(await tx.get(ref)).updateTime?.isEqual(version))
        throw failedPrecondition("Revision changed. Reload before editing.");
      await checkQuestion(
        tx,
        String(data.curriculumId),
        payload.statementHash,
        String(data.contentId),
      );
      const patch: Record<string, unknown> = {
        authorUids: FieldValue.arrayUnion(caller.uid),
        subjectId: subject,
        chapterId: context.chapterId ?? null,
        topicId: context.topicId ?? null,
        status: "draft",
        reviewedAt: null,
        reviewedBy: null,
        reviewerUid: null,
        selfReviewOverride: false,
        reviewComment: null,
        updatedAt: FieldValue.serverTimestamp(),
        ...payload,
      };
      for (const key of [
        "titleEn",
        "titleHi",
        "descriptionEn",
        "descriptionHi",
        "language",
        "difficulty",
        "ownershipDeclaration",
      ] as const) {
        if (input[key] !== undefined) patch[key] = input[key];
      }
      tx.update(ref, patch);
      if (keyData) {
        tx.set(store.doc(`questionKeys/${input.revisionId}`), {
          revisionId: input.revisionId,
          ...keyData,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      await auditInTx(
        tx,
        caller.uid,
        "content_revision_updated",
        caller.uid,
        `revision:${input.revisionId}`,
      );
    });
    return { updated: true };
  },
);

const listInput = z.object({
  type: z.enum(CONTENT_TYPES).optional(),
  status: z.string().trim().max(40).optional(),
  curriculumId: z.string().trim().min(1).max(200).optional(),
  chapterId: z.string().trim().min(1).max(300).optional(),
  topicId: z.string().trim().min(1).max(300).optional(),
  contributorUid: z.string().trim().min(1).max(200).optional(),
  // Phase 5J.4: nullable so callable-transport undefined→null never breaks listing.
  language: z.string().trim().min(2).max(8).nullable().optional(),
  cursor: z.string().nullable().optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

export const listContentRevisions = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(listInput, request.data ?? {});
    // Phase 5J.3: equality-only query + in-memory sort (where+orderBy on
    // different fields requires a composite index absent on live Spark).
    let query: FirebaseFirestore.Query = db().collection("contentRevisions");
    if (caller.role === "contributor") {
      query = query.where("contributorUid", "==", caller.uid);
    } else if (caller.role === "reviewer") {
      // Reviewers browse the queue-relevant statuses via status filter below.
    } else if (!isEditorOrAbove(caller) && caller.role !== "admin" && !isSuperAdmin(caller)) {
      throw permissionDenied("This account cannot list CMS content.");
    }
    if (input.contributorUid && caller.role !== "contributor") {
      query = query.where("contributorUid", "==", input.contributorUid);
    }
    if (input.type) query = query.where("type", "==", input.type);
    if (input.status) query = query.where("status", "==", input.status);
    if (input.curriculumId) query = query.where("curriculumId", "==", input.curriculumId);
    if (input.chapterId) query = query.where("chapterId", "==", input.chapterId);
    if (input.topicId) query = query.where("topicId", "==", input.topicId);
    if (input.language) query = query.where("language", "==", input.language);
    const pageSize = Math.min(input.limit ?? 20, 50);
    const snap = await query.limit(500).get();
    let rows = snap.docs
      .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
      .sort((a, b) => {
        const ams =
          (a.data.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
        const bms =
          (b.data.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ?? 0;
        return bms - ams || a.id.localeCompare(b.id);
      });
    if (caller.role === "reviewer") {
      rows = rows.filter((row) =>
        ["submitted", "under_review", "approved", "published"].includes(String(row.data.status)),
      );
    }
    if (input.search) {
      const needle = input.search.toLowerCase();
      rows = rows.filter((row) =>
        [row.data.titleEn, row.data.titleHi, row.data.contentId]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(needle)),
      );
    }
    // Offset cursors (numeric) with legacy ISO-date continuation support,
    // matching the 5J.3 paginateRows contract used by structure lists.
    let offset = 0;
    if (input.cursor) {
      if (/^\d+$/.test(input.cursor)) {
        offset = Number(input.cursor);
      } else {
        const when = Date.parse(input.cursor);
        if (!Number.isNaN(when)) {
          const idx = rows.findIndex(
            (row) =>
              ((row.data.updatedAt as { toDate?: () => Date } | undefined)?.toDate?.()?.getTime() ??
                0) < when,
          );
          offset = idx === -1 ? rows.length : idx;
        }
      }
    }
    const page = rows.slice(offset, offset + pageSize);
    return {
      items: page.map((row) => ({
        ...projectRevision(row.id, row.data),
        canAuthor:
          isEditorOrAbove(caller) ||
          (caller.role === "contributor" && row.data.contributorUid === caller.uid),
        canPublish: isSuperAdmin(caller),
        canReview:
          isSuperAdmin(caller) ||
          (caller.role === "reviewer" && row.data.contributorUid !== caller.uid),
      })),
      nextCursor: offset + pageSize < rows.length ? String(offset + pageSize) : null,
    };
  },
);

async function transitionRevision(
  request: CallableRequest,
  target: RevisionStatus,
  action: string,
  notifyContributor: (data: Record<string, unknown>) => { title: string; body: string } | null,
) {
  const caller = await loadCmsCaller(request);
  const input = parseInput(
    z.object({ revisionId: z.string().trim().min(1).max(300) }),
    request.data ?? {},
  );
  const store = db();
  const ref = store.doc(`contentRevisions/${input.revisionId}`);
  const { data, version } = await loadRevision(input.revisionId);
  const isOwner = data.contributorUid === caller.uid;
  if (!isOwner && !isEditorOrAbove(caller)) {
    throw permissionDenied("You cannot change this content's workflow state.");
  }
  const from = String(data.status) as RevisionStatus;
  if (!canTransition(from, target)) {
    throw failedPrecondition(`Cannot move content from ${from} to ${target}.`);
  }
  await authorizeSource(caller, data);
  const note = notifyContributor(data);
  await store.runTransaction(async (tx) => {
    if (!(await tx.get(ref)).updateTime?.isEqual(version))
      throw failedPrecondition("Revision changed. Refresh before continuing.");
    tx.update(ref, {
      reviewerUid: null,
      status: target,
      ...(target === "submitted"
        ? { reviewedAt: null, reviewedBy: null, reviewComment: null, selfReviewOverride: false }
        : {}),
      submittedAt:
        target === "submitted" ? FieldValue.serverTimestamp() : (data.submittedAt ?? null),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(
      tx,
      caller.uid,
      action,
      String(data.contributorUid),
      `revision:${input.revisionId}`,
    );
    if (note && data.contributorUid !== caller.uid) {
      await notify(
        tx,
        String(data.contributorUid),
        action,
        note.title,
        note.body,
        input.revisionId,
      );
    }
  });
  return { status: target };
}

export const submitContentForReview = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => transitionRevision(request, "submitted", "content_submitted", () => null),
);

export const archiveContentRevision = onCall({ enforceAppCheck: false, cors: true }, (request) =>
  transitionRevision(request, "archived", "content_archived", () => null),
);

/** Never return a historical revision to editable status. Copy its private key server-side. */
export const manageContentDraft = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const { revisionId, operation } = parseInput(
      z
        .object({
          revisionId: z
            .string()
            .min(1)
            .max(300)
            .regex(/^[^/]+$/),
          operation: z.enum(["restore", "withdraw", "revise"]),
        })
        .strict(),
      request.data,
    );
    const store = db(),
      ref = store.doc("contentRevisions/" + revisionId);
    const { data, version } = await loadRevision(revisionId);
    const subjectId = await authorizeSource(caller, data);
    const status = String(data.status) as RevisionStatus;
    const valid =
      operation === "restore"
        ? status === "archived" && canTransition(status, "draft")
        : operation === "withdraw"
          ? ["submitted", "under_review"].includes(status) && canTransition(status, "draft")
          : ["approved", "published", "unpublished"].includes(status);
    if (!valid) throw failedPrecondition("This revision cannot enter that workflow.");
    return store.runTransaction(async (tx) => {
      if (!(await tx.get(ref)).updateTime?.isEqual(version))
        throw failedPrecondition("Revision changed. Refresh before continuing.");
      const now = FieldValue.serverTimestamp();
      const reset = {
        status: "draft",
        updatedAt: now,
        submittedAt: null,
        reviewerUid: null,
        reviewedBy: null,
        reviewedAt: null,
        reviewComment: null,
        selfReviewOverride: false,
      };
      let id = revisionId;
      if (operation === "withdraw") {
        tx.update(ref, reset);
      } else {
        const history = await tx.get(
          store.collection("contentRevisions").where("contentId", "==", data.contentId),
        );
        if (
          history.docs.some(
            (d) =>
              d.get("supersedesRevisionId") === revisionId &&
              ["draft", "submitted", "under_review", "changes_requested"].includes(d.get("status")),
          )
        )
          throw failedPrecondition("An open revision already exists.");
        const revisionNumber =
          Math.max(...history.docs.map((d) => Number(d.get("revisionNumber")))) + 1;
        id = data.contentId + "-r" + revisionNumber;
        const key =
          data.type === "question" ? await tx.get(store.doc("questionKeys/" + revisionId)) : null;
        if (key && !key.exists) throw failedPrecondition("Missing question key.");
        await checkQuestion(
          tx,
          String(data.curriculumId),
          data.statementHash,
          String(data.contentId),
        );
        tx.create(store.doc("contentRevisions/" + id), {
          ...data,
          ...reset,
          authorUids: [
            ...new Set([...(Array.isArray(data.authorUids) ? data.authorUids : []), caller.uid]),
          ],
          subjectId,
          revisionId: id,
          revisionNumber,
          supersedesRevisionId: revisionId,
          createdAt: now,
          creationDigest: null,
          publishedAt: null,
          publishedBy: null,
          unpublishedAt: null,
          unpublishedBy: null,
          unpublishReason: null,
        });
        if (key)
          tx.create(store.doc("questionKeys/" + id), {
            ...key.data(),
            revisionId: id,
            createdAt: now,
          });
      }
      await auditInTx(
        tx,
        caller.uid,
        "content_" + operation,
        String(data.contributorUid),
        "revision:" + revisionId + "->" + id,
      );
      return { revisionId: id, status: "draft" };
    });
  },
);

// Re-exported for limits documentation/tests.
export { ASSET_LIMITS };
