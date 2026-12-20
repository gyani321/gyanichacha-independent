import {
  authorizeWrite,
  capabilities,
  covered,
  decodedBlocks,
  docId,
  effectiveStatus,
  recordAction,
  requireVersion,
  stale,
  versionOf,
  type Doc,
} from "./publishing";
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
  failedPrecondition,
  isoOf,
  isEditorOrAbove,
  loadCmsCaller,
  loadCurriculumRef,
  notify,
  stripNullValues,
  type CmsCaller,
} from "./shared";
import { assertAssetUsable, ASSET_LIMITS } from "./assets";
import { CONTENT_TYPES, canTransition, type RevisionStatus } from "./workflow";
import {
  normalizeStatementForHash,
  isSafeHttpUrl,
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
  changeSummary: z.string().trim().max(500).optional(),
  draftOnly: z.boolean().optional(),
  subjectId: docId.max(200).optional(),
  curriculumId: docId.max(200),
  chapterId: docId.nullable().optional(),
  topicId: docId.nullable().optional(),
  titleEn: z.string().trim().min(1).max(300),
  titleHi: z.string().trim().max(300).optional(),
  descriptionEn: z.string().trim().max(2000).optional(),
  descriptionHi: z.string().trim().max(2000).optional(),
  language: z.string().trim().min(2).max(8),
  difficulty: z.enum(["foundation", "intermediate", "advanced"]).nullable().optional(),
  ownershipDeclaration: z.string().trim().min(10).max(1000),
  supersedesRevisionId: docId.optional(),
  // video
  videoSourceType: z.enum(["upload", "external"]).optional(),
  assetId: docId.max(200).nullable().optional(),
  externalUrl: z.string().trim().max(1000).nullable().optional(),
  durationSec: z.number().int().min(0).max(86400).nullable().optional(),
  // note/resource/lesson
  resourceKind: z
    .enum(["pdf", "image", "worksheet", "diagram", "revision_notes", "formula_sheet", "summary"])
    .nullable()
    .optional(),
  blocks: z.array(blockSchema).max(200).optional(),
  imageAssetIds: z.array(docId.max(200)).max(20).optional(),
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
        questionRevisionId: docId,
        marksOverride: z.number().finite().min(0).max(1000).optional(),
      }),
    )
    .max(200)
    .optional(),
});

const draftInput = contentInput.extend({
  ownershipDeclaration: z.string().trim().max(1000).default(""),
  options: z
    .array(optionSchema.extend({ labelEn: z.string().trim().max(500) }))
    .max(12)
    .optional(),
});
function parseContent(value: unknown) {
  const raw = stripNullValues(value) as Doc;
  if (Buffer.byteLength(JSON.stringify(raw)) > 750000) throw failedPrecondition("Draft too large.");
  return parseInput(raw?.draftOnly === true ? draftInput : contentInput, raw);
}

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

function draftPayload(input: ContentInput) {
  const payload: Doc = { tags: input.tags ?? [] };
  let keyData: Doc | null = null;
  if (input.type === "lesson") {
    payload.blocks = encodeBlocks(input.blocks);
    payload.imageAssetIds = input.imageAssetIds ?? [];
    payload.readingMinutes = input.readingMinutes ?? null;
  }
  if (input.type === "note" || input.type === "resource") {
    payload.resourceKind = input.resourceKind ?? null;
    payload.blocks = encodeBlocks(input.blocks);
    payload.assetId = input.assetId ?? null;
    payload.readingMinutes = input.readingMinutes ?? null;
  }
  if (input.type === "video") {
    payload.videoSourceType = input.videoSourceType ?? "external";
    payload.externalUrl = input.externalUrl ?? null;
    payload.externalVideoId = input.externalUrl ? parseYouTubeVideoId(input.externalUrl) : null;
    payload.assetId = input.videoSourceType === "upload" ? (input.assetId ?? null) : null;
    payload.durationSec = input.durationSec ?? null;
  }
  if (input.type === "question") {
    Object.assign(payload, {
      questionType: input.questionType ?? null,
      statementEn: input.statementEn ?? "",
      statementHi: input.statementHi ?? null,
      options: input.options ?? [],
      explanationEn: input.explanationEn ?? null,
      explanationHi: input.explanationHi ?? null,
      solutionStepsEn: input.solutionStepsEn ?? [],
      suggestedMarks: input.suggestedMarks ?? 1,
      suggestedMinutes: input.suggestedMinutes ?? null,
      statementHash: input.statementEn
        ? sha256(normalizeStatementForHash(input.statementEn))
        : null,
    });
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
    payload.questionItems = (input.questionItems ?? []).map((q) => ({
      questionRevisionId: q.questionRevisionId,
      marks: q.marksOverride ?? null,
    }));
    payload.marksTotal = null;
  }
  return { payload, keyData };
}
// Firestore cannot store an array directly inside another array.
function encodeBlocks(blocks: ContentInput["blocks"]) {
  return (blocks ?? []).map((b) =>
    b.rows ? { ...b, rows: b.rows.map((cells) => ({ cells })) } : b,
  );
}
export function asInput(data: Doc, key?: Doc) {
  return {
    ...data,
    ...key,
    blocks: decodedBlocks(data.blocks),
    externalUrl:
      data.externalUrl ??
      (data.externalVideoId ? "https://youtu.be/" + data.externalVideoId : undefined),
    questionItems: Array.isArray(data.questionItems)
      ? data.questionItems.map((q) => ({
          questionRevisionId: q.questionRevisionId,
          marksOverride: q.marks ?? q.marksOverride,
        }))
      : undefined,
  };
}

export function assertQuestionIntegrity(row: Doc, key: Doc | undefined, id: string) {
  if (!key || key.revisionId !== id || row.type !== "question")
    throw failedPrecondition("Missing question key.");
  const q = contentInput
    .pick({
      questionType: true,
      options: true,
      statementEn: true,
      suggestedMarks: true,
      correctOptionIds: true,
      correctBoolean: true,
      acceptedNumeric: true,
      tolerance: true,
      acceptedAnswers: true,
      modelAnswer: true,
    })
    .safeParse(stripNullValues({ ...row, ...key }));
  if (
    !q.success ||
    !q.data.questionType ||
    !q.data.statementEn ||
    validateQuestion({
      ...q.data,
      type: q.data.questionType,
      statementEn: q.data.statementEn,
      suggestedMarks: q.data.suggestedMarks ?? 1,
    }).length
  )
    throw failedPrecondition("Invalid question key or statement.");
}

export async function validatePublication(caller: CmsCaller, row: Doc, key?: Doc) {
  const input = parseInput(
    contentInput,
    stripNullValues({ ...asInput(row, key), draftOnly: false }),
  );
  if (input.type === "question" && !key) throw failedPrecondition("Missing question key.");
  if (
    input.type === "question_set" &&
    new Set(input.questionItems?.map((q) => q.questionRevisionId)).size !==
      input.questionItems?.length
  )
    throw failedPrecondition("Duplicate questions are not permitted.");
  return (await validateTypePayload(caller, input)).payload;
}

async function validateTypePayload(
  caller: CmsCaller,
  input: ContentInput,
): Promise<{
  payload: Record<string, unknown>;
  keyData: Record<string, unknown> | null;
  marksTotal?: number;
}> {
  if (input.draftOnly) return draftPayload(input);
  const payload: Record<string, unknown> = { tags: input.tags ?? [] };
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
    }
    if (input.assetId) await assertAssetUsable(input.assetId, caller);
    if (!input.assetId && !input.descriptionEn && !input.descriptionHi && !input.blocks?.length)
      throw failedPrecondition("Add text or a verified file before publishing.");
    payload.resourceKind = input.resourceKind;
    payload.assetId = input.assetId ?? null;
    payload.readingMinutes = input.readingMinutes ?? null;
  }

  if (input.type === "lesson" || input.type === "note" || input.type === "resource") {
    if (input.type === "lesson" && !input.blocks?.length) {
      throw failedPrecondition("Lessons need at least one content block.");
    }
    for (const block of input.blocks ?? []) {
      if (block.type === "link") {
        if (!block.href || !isSafeHttpUrl(block.href)) {
          throw failedPrecondition("Lesson links must be http(s) URLs.");
        }
      } else if (block.type === "list") {
        if (!block.items || block.items.length === 0)
          throw failedPrecondition("List blocks need items.");
      } else if (block.type === "table") {
        if (!block.rows || block.rows.length === 0 || block.rows.some((r) => !r.some(Boolean)))
          throw failedPrecondition("Table blocks need rows.");
      } else if (!block.text) {
        throw failedPrecondition(`${block.type} blocks need text.`);
      }
    }
    if (input.type === "lesson") {
      for (const assetId of input.imageAssetIds ?? []) await assertAssetUsable(assetId, caller);
      payload.imageAssetIds = input.imageAssetIds ?? [];
    }
    payload.blocks = encodeBlocks(input.blocks);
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
      if (!Number.isFinite(marks) || marks <= 0)
        throw failedPrecondition("Set marks must be positive.");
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

export async function checkQuestion(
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
  const input = parseContent(rawInput);
  const store = db();
  const curriculum = await loadCurriculumRef(store, input.curriculumId);

  const subjectHint = await authorizeContext(caller, input);
  const { payload, keyData } = await validateTypePayload(caller, {
    ...input,
    subjectId: subjectHint ?? undefined,
  });

  let owner = caller.uid;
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
    // Older clients can request a successor. Never mutate a published source.
    if (!["changes_requested", "rejected", "draft", "published"].includes(String(prev.status))) {
      throw failedPrecondition(
        "Only draft, changes-requested, rejected or published revisions can be revised; submitted/approved revisions are immutable.",
      );
    }
    owner = String(prev.contributorUid);
    contentId = String(prev.contentId);
    supersedesRevisionId = input.supersedesRevisionId;
    const siblings = await store
      .collection("contentRevisions")
      .where("contentId", "==", contentId)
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
    await authorizeWrite(tx, caller, {
      ...input,
      subjectId: subjectHint,
      contributorUid: owner,
      boardId: curriculum.boardId,
      grade: curriculum.grade,
    });
    if (existing.exists) {
      if (
        input.requestId &&
        !supersedesRevisionId &&
        existing.get("contributorUid") === caller.uid
      ) {
        if (
          existing.get("creationDigest") !== sha256(JSON.stringify(input)) ||
          existing.get("status") !== "draft" ||
          existing.get("lastMutationId") !== input.requestId ||
          existing.get("discarded") ||
          existing.get("supersededBy")
        )
          throw stale();
        return;
      }
      throw alreadyExists("Revision");
    }
    let pendingSource: FirebaseFirestore.DocumentReference | undefined;
    if (supersedesRevisionId) {
      const prior = await tx.get(store.doc("contentRevisions/" + supersedesRevisionId));
      const revisions = await tx.get(
        store.collection("contentRevisions").where("contentId", "==", contentId),
      );
      const control = await tx.get(store.doc("contentControls/" + contentId));
      if (
        !prior.exists ||
        prior.get("discarded") ||
        prior.get("supersededBy") ||
        control.get("archivedRevisionId") === prior.id ||
        prior.get("contributorUid") !== owner ||
        prior.get("contentId") !== contentId ||
        prior.get("curriculumId") !== input.curriculumId ||
        revisions.docs.some(
          (d) => !d.get("discarded") && d.get("revisionNumber") > prior.get("revisionNumber"),
        )
      )
        throw stale();
      await authorizeWrite(tx, caller, prior.data()!);
      if (!["draft", "changes_requested", "rejected", "published"].includes(prior.get("status")))
        throw stale();
      if (openStatus(prior.get("status")) && !prior.get("publishedAt")) pendingSource = prior.ref;
    }
    await checkQuestion(
      tx,
      input.curriculumId,
      payload.statementHash,
      supersedesRevisionId ? contentId : undefined,
    );
    if (pendingSource) tx.update(pendingSource, { supersededBy: revisionId });
    tx.create(ref, {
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
      lastMutationId: input.requestId ?? null,
      creationDigest: input.requestId ? sha256(JSON.stringify(input)) : null,
      titleEn: input.titleEn,
      titleHi: input.titleHi ?? null,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      language: input.language,
      difficulty: input.difficulty ?? null,
      ownershipDeclaration: input.ownershipDeclaration,
      contributorUid: owner,
      editedBy: caller.uid,
      changeSummary: input.changeSummary ?? null,
      authorUids: [...new Set([owner, caller.uid])],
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
    await recordAction(tx, caller, "content_revision_created", {
      contentId,
      revisionId,
      contributorUid: owner,
    });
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

function projectRevision(id: string, d: Record<string, unknown>): Doc {
  const {
    editDigest: _edit,
    lastMutationId: _mutation,
    statementHash: _omit,
    creationDigest: _digest,
    authorUids: _authors,
    ...rest
  } = d;
  void _edit;
  void _mutation;
  void _digest;
  void _authors;
  void _omit;
  return {
    ...(rest as Doc),
    ...(d.blocks ? { blocks: decodedBlocks(d.blocks) } : {}),
    id,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
    submittedAt: isoOf(d.submittedAt),
    reviewedAt: isoOf(d.reviewedAt),
    publishedAt: isoOf(d.publishedAt),
  };
}

async function loadRevision(revisionId: string) {
  const snap = await db().doc(`contentRevisions/${revisionId}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Content revision was not found.");
  if (snap.get("supersededBy")) throw stale();
  return { id: snap.id, version: snap.updateTime!, data: snap.data() as Record<string, unknown> };
}

function openStatus(status: unknown) {
  return [
    "draft",
    "submitted",
    "under_review",
    "changes_requested",
    "approved",
    "rejected",
  ].includes(String(status));
}
function mayRead(caller: CmsCaller, row: Doc, access: Awaited<ReturnType<typeof capabilities>>) {
  if (caller.role === "contributor")
    return row.contributorUid === caller.uid && covered(access.scopes, row);
  if (caller.role === "reviewer")
    return ["submitted", "under_review", "approved", "published"].includes(String(row.status));
  return isEditorOrAbove(caller) || caller.role === "admin";
}
function view(
  snap: FirebaseFirestore.DocumentSnapshot,
  caller: CmsCaller,
  access: Awaited<ReturnType<typeof capabilities>>,
  liveId: string | null,
  control: Doc,
): Doc & { id: string; status: string; version: string } {
  const data = snap.data() as Doc;
  const status = effectiveStatus(data, liveId, control);
  return {
    ...projectRevision(snap.id, data),
    id: snap.id,
    status,
    version: versionOf(snap),
    liveRevisionId: liveId,
    held: control.hold === true,
    canAuthor: access.canAuthor,
    canPublish: access.canPublish && control.hold !== true,
    canModerate: access.superAdmin,
    canReview:
      access.superAdmin || (caller.role === "reviewer" && data.contributorUid !== caller.uid),
  };
}

export const getContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const { revisionId } = parseInput(z.object({ revisionId: docId }), request.data);
    const store = db(),
      snap = await store.doc("contentRevisions/" + revisionId).get();
    if (!snap.exists) throw new HttpsError("not-found", "Revision unavailable.");
    const data = snap.data() as Doc,
      access = await capabilities(caller);
    if (!mayRead(caller, data, access)) throw permissionDenied("Revision not available.");
    const contentId = String(data.contentId);
    const [live, control, history, events] = await Promise.all([
      store.doc("publishedContent/" + contentId).get(),
      store.doc("contentControls/" + contentId).get(),
      store.collection("contentRevisions").where("contentId", "==", contentId).get(),
      access.superAdmin
        ? store.collection("auditLogs").where("contentId", "==", contentId).get()
        : null,
    ]);
    const project = (d: FirebaseFirestore.DocumentSnapshot) =>
      view(d, caller, access, live.get("revisionId") ?? null, control.data() ?? {});
    const revision = project(snap);
    if (caller.role === "reviewer" && !mayRead(caller, revision, access))
      throw permissionDenied("Outside review queue.");
    const canSeeKey = access.canAuthor || caller.role === "reviewer";
    const key =
      canSeeKey && data.type === "question"
        ? await store.doc("questionKeys/" + revisionId).get()
        : null;
    return {
      revision,
      answerKey: key?.data() ?? null,
      history: history.docs
        .filter((d) => mayRead(caller, d.data(), access))
        .map(project)
        .filter((d) => caller.role !== "reviewer" || mayRead(caller, d, access))
        .sort((a, b) => Number(b.revisionNumber) - Number(a.revisionNumber))
        .map((d) => ({
          id: d.id,
          contentId,
          revisionNumber: d.revisionNumber,
          type: d.type,
          status: d.status,
          titleEn: d.titleEn,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
          publishedAt: d.publishedAt,
          publishedBy: d.publishedBy ?? null,
          editedBy: d.editedBy ?? d.contributorUid,
          contributorUid: d.contributorUid,
          changeSummary: d.changeSummary ?? null,
          publicationMethod: d.publicationMethod ?? null,
          version: d.version,
        })),
      events:
        events?.docs
          .map((d) => ({
            action: d.get("action"),
            actorUid: d.get("actorUid"),
            revisionId: d.get("revisionId"),
            reason: d.get("reason") ?? null,
            at: isoOf(d.get("createdAt")),
          }))
          .sort((a, b) => String(b.at).localeCompare(String(a.at))) ?? [],
    };
  },
);

// A full form saves against the exact version opened. Only the draft is ever
// modified. Fork on first save, never just for opening an editor.
export const updateContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const { revisionId, expectedVersion, mutationId } = parseInput(
      z.object({
        revisionId: docId,
        expectedVersion: z.string().min(1).max(100),
        mutationId: z.string().uuid(),
      }),
      request.data,
    );
    const store = db(),
      source = store.doc("contentRevisions/" + revisionId);
    const input = parseContent(request.data);
    const subjectId = await authorizeContext(caller, input);
    const { payload, keyData } = await validateTypePayload(caller, {
      ...input,
      subjectId: subjectId ?? undefined,
    });
    const digest = sha256(JSON.stringify(input));
    return store.runTransaction(async (tx) => {
      const snap = await tx.get(source);
      if (!snap.exists) throw stale();
      const data = snap.data() as Doc;
      await authorizeWrite(tx, caller, data);
      if (input.type !== data.type || input.curriculumId !== data.curriculumId)
        throw failedPrecondition("A revision keeps its type and curriculum.");
      const contentId = String(data.contentId);
      const [history, control, live] = await Promise.all([
        tx.get(store.collection("contentRevisions").where("contentId", "==", contentId)),
        tx.get(store.doc("contentControls/" + contentId)),
        tx.get(store.doc("publishedContent/" + contentId)),
      ]);
      const repeat = history.docs.find((d) => d.get("lastMutationId") === mutationId);
      if (repeat) {
        if (
          repeat.get("editDigest") !== digest ||
          repeat.get("editedBy") !== caller.uid ||
          repeat.get("status") !== "draft"
        )
          throw stale();
        return { updated: true, revisionId: repeat.id, version: versionOf(repeat) };
      }
      requireVersion(snap, expectedVersion);
      const status = effectiveStatus(data, live.get("revisionId"), control.data() ?? {});
      if (
        status === "archived" ||
        data.discarded ||
        data.supersededBy ||
        history.docs.some(
          (d) =>
            !d.get("discarded") && Number(d.get("revisionNumber")) > Number(data.revisionNumber),
        )
      )
        throw stale();
      const fork = status !== "draft";
      const revisionNumber = fork
        ? Math.max(...history.docs.map((d) => Number(d.get("revisionNumber")))) + 1
        : Number(data.revisionNumber);
      const id = fork ? contentId + "-r" + revisionNumber : revisionId;
      const now = FieldValue.serverTimestamp();
      const patch = {
        ...payload,
        revisionId: id,
        revisionNumber,
        type: data.type,
        contentId,
        contributorUid: data.contributorUid,
        authorUids: [
          ...new Set([
            ...(Array.isArray(data.authorUids) ? data.authorUids : []),
            data.contributorUid,
            caller.uid,
          ]),
        ],
        curriculumId: data.curriculumId,
        boardId: data.boardId ?? null,
        grade: data.grade ?? null,
        subjectId,
        chapterId: input.chapterId ?? null,
        topicId: input.topicId ?? null,
        titleEn: input.titleEn,
        titleHi: input.titleHi ?? null,
        descriptionEn: input.descriptionEn ?? null,
        descriptionHi: input.descriptionHi ?? null,
        language: input.language,
        difficulty: input.difficulty ?? null,
        ownershipDeclaration: input.ownershipDeclaration,
        editedBy: caller.uid,
        updatedAt: now,
        status: "draft",
        changeSummary: input.changeSummary ?? null,
        lastMutationId: mutationId,
        editDigest: digest,
        supersedesRevisionId: fork ? revisionId : (data.supersedesRevisionId ?? null),
        createdAt: fork ? now : (data.createdAt ?? now),
        creationDigest: fork ? null : (data.creationDigest ?? null),
      };
      await authorizeWrite(tx, caller, patch);
      await checkQuestion(tx, input.curriculumId, payload.statementHash, contentId);
      if (fork && openStatus(data.status) && !data.publishedAt)
        tx.update(source, { supersededBy: id });
      if (fork) tx.create(store.doc("contentRevisions/" + id), patch);
      else tx.update(source, patch);
      if (keyData)
        tx.set(store.doc("questionKeys/" + id), { revisionId: id, ...keyData, updatedAt: now });
      await recordAction(
        tx,
        caller,
        "content_revision_updated",
        patch,
        input.changeSummary ?? null,
      );
      return { updated: true, revisionId: id, version: mutationId };
    });
  },
);

const listInput = z.object({
  workspace: z.boolean().optional(),
  types: z.array(z.enum(CONTENT_TYPES)).min(1).max(CONTENT_TYPES.length).optional(),
  type: z.enum(CONTENT_TYPES).optional(),
  status: z.string().trim().max(40).optional(),
  curriculumId: docId.max(200).optional(),
  chapterId: docId.optional(),
  topicId: docId.optional(),
  contributorUid: docId.max(200).optional(),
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
    const access = await capabilities(caller);
    if (!access.canAuthor && caller.role !== "admin" && caller.role !== "reviewer")
      throw permissionDenied("CMS access required.");
    const store = db();
    // Page by stable identity so draft and live versions are never split
    // across pages. No compound order/index needed for filtered workspaces.
    const limit = input.limit ?? 20;
    let query = store.collection("contentRevisions").orderBy("contentId");
    if (input.cursor) query = query.startAfter(input.cursor);
    const snap = await query.limit(201).get();
    const docs = [...snap.docs];
    if (docs.length > 200) {
      const tail = docs[200]!.get("contentId");
      if (docs[0]!.get("contentId") === tail) {
        const all = await store.collection("contentRevisions").where("contentId", "==", tail).get();
        docs.splice(0, docs.length, ...all.docs);
      } else while (docs.at(-1)?.get("contentId") === tail) docs.pop();
    }
    const groups = new Map<string, FirebaseFirestore.QueryDocumentSnapshot[]>();
    for (const d of docs) {
      const row = d.data();
      if (
        !mayRead(caller, row, access) ||
        row.discarded ||
        row.supersededBy ||
        (input.type && input.type !== row.type) ||
        (input.types && !input.types.includes(row.type)) ||
        (input.contributorUid && input.contributorUid !== row.contributorUid)
      )
        continue;
      const id = String(row.contentId);
      const list = groups.get(id) ?? [];
      list.push(d);
      groups.set(id, list);
    }
    const ids = [...groups.keys()];
    const controls = ids.length
      ? await store.getAll(...ids.map((id) => store.doc("contentControls/" + id)))
      : [];
    const active = ids.length
      ? await store.getAll(...ids.map((id) => store.doc("publishedContent/" + id)), {
          fieldMask: ["revisionId"],
        })
      : [];
    const items: Doc[] = [];
    let nextCursor = snap.size > 200 ? String(docs.at(-1)?.get("contentId")) : null;
    for (const [index, id] of ids.entries()) {
      const liveId = active[index]?.get("revisionId") ?? null;
      const rows = groups
        .get(id)!
        .sort((a, b) => Number(b.get("revisionNumber")) - Number(a.get("revisionNumber")));
      const visible = rows
        .map((d) => view(d, caller, access, liveId, controls[index]?.data() ?? {}))
        .filter((r) => mayRead(caller, r, access));
      const latest = visible[0];
      if (!latest) continue;
      const working = liveId && latest.id !== liveId && openStatus(latest.status);
      const row = input.workspace ? [latest] : visible;
      for (const r of row) {
        if (
          input.status === "legacy"
            ? !["submitted", "under_review", "changes_requested", "approved", "rejected"].includes(
                r.status,
              )
            : input.status === "changes"
              ? !working
              : input.status === "published" && input.workspace
                ? !liveId
                : input.status && r.status !== input.status
        )
          continue;
        if (
          (input.curriculumId && r.curriculumId !== input.curriculumId) ||
          (input.chapterId && r.chapterId !== input.chapterId) ||
          (input.topicId && r.topicId !== input.topicId) ||
          (input.language && r.language !== input.language)
        )
          continue;
        if (
          input.search &&
          ![r.titleEn, r.titleHi, id, r.contributorUid].some((v) =>
            String(v ?? "")
              .toLowerCase()
              .includes(input.search!.toLowerCase()),
          )
        )
          continue;
        // Lists contain metadata only. Open the scoped detail to read material.
        const compact = { ...r, hasChanges: !!working, liveRevisionId: liveId } as Doc;
        for (const k of [
          "blocks",
          "options",
          "explanationEn",
          "explanationHi",
          "solutionStepsEn",
          "imageAssetIds",
        ])
          delete compact[k];
        items.push(compact);
      }
      if (items.length >= limit) {
        if (index < ids.length - 1) nextCursor = id;
        break;
      }
    }
    return { items, nextCursor };
  },
);

async function transitionRevision(
  request: CallableRequest,
  target: RevisionStatus,
  action: string,
  notifyContributor: (data: Record<string, unknown>) => { title: string; body: string } | null,
) {
  const caller = await loadCmsCaller(request);
  const input = parseInput(z.object({ revisionId: docId }), request.data ?? {});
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
    await authorizeWrite(tx, caller, data);
    tx.update(ref, {
      reviewerUid: null,
      status: target,
      lastMutationId: null,
      ...(target === "submitted"
        ? { reviewedAt: null, reviewedBy: null, reviewComment: null, selfReviewOverride: false }
        : {}),
      submittedAt:
        target === "submitted" ? FieldValue.serverTimestamp() : (data.submittedAt ?? null),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await recordAction(tx, caller, action, data);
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

export const archiveContentRevision = onCall(
  { enforceAppCheck: false, cors: true },
  async (req) => {
    const caller = await loadCmsCaller(req);
    const { revisionId, reason, discard, expectedVersion } = parseInput(
      z
        .object({
          revisionId: docId,
          reason: z.string().trim().min(3).max(1000).optional(),
          discard: z.boolean().optional(),
          expectedVersion: z.string().max(100).optional(),
        })
        .strict(),
      req.data,
    );
    const store = db();
    return store.runTransaction(async (tx) => {
      const snap = await tx.get(store.doc("contentRevisions/" + revisionId));
      if (!snap.exists) throw stale();
      const row = snap.data() as Doc;
      await authorizeWrite(tx, caller, row, false, true);
      if (expectedVersion || discard) requireVersion(snap, expectedVersion);
      const live = await tx.get(store.doc("publishedContent/" + row.contentId));
      const control = await tx.get(store.doc("contentControls/" + row.contentId));
      const status = effectiveStatus(row, live.get("revisionId"), control.data() ?? {});
      if (status === "archived" || status === "published" || row.discarded || row.supersededBy)
        throw failedPrecondition("Unpublish before archiving.");
      const history = await tx.get(
        store.collection("contentRevisions").where("contentId", "==", row.contentId),
      );
      if (
        history.docs.some(
          (d) => !d.get("discarded") && d.get("revisionNumber") > Number(row.revisionNumber),
        )
      )
        throw stale();
      const now = FieldValue.serverTimestamp();
      if (live.exists && !discard)
        throw failedPrecondition("Discard the draft or unpublish first.");
      if (discard && (!live.exists || !openStatus(status))) throw stale();
      if (!discard && caller.role === "super-admin" && row.contributorUid !== caller.uid && !reason)
        throw failedPrecondition("Removal reason required.");
      if (status !== "unpublished")
        tx.update(snap.ref, { status: "archived", discarded: !!discard, updatedAt: now });
      if (!discard)
        tx.set(
          control.ref,
          {
            archivedRevisionId: revisionId,
            updatedAt: now,
            ...(caller.role === "super-admin" && row.contributorUid !== caller.uid
              ? { hold: true }
              : {}),
          },
          { merge: true },
        );
      await recordAction(
        tx,
        caller,
        discard ? "content_draft_discarded" : "content_archived",
        row,
        reason ?? null,
      );
      return { status: "archived" };
    });
  },
);

export const manageContentDraft = onCall({ enforceAppCheck: false, cors: true }, async (req) => {
  const caller = await loadCmsCaller(req);
  const { revisionId, operation, expectedVersion } = parseInput(
    z
      .object({
        revisionId: docId,
        operation: z.enum(["restore", "withdraw", "revise", "history"]),
        expectedVersion: z.string().max(100).optional(),
      })
      .strict(),
    req.data,
  );
  const store = db();
  return store.runTransaction(async (tx) => {
    const snap = await tx.get(store.doc("contentRevisions/" + revisionId));
    if (!snap.exists) throw stale();
    const row = snap.data() as Doc;
    await authorizeWrite(tx, caller, row);
    if (expectedVersion) requireVersion(snap, expectedVersion);
    const live = await tx.get(store.doc("publishedContent/" + row.contentId));
    const control = await tx.get(store.doc("contentControls/" + row.contentId));
    const status = effectiveStatus(row, live.get("revisionId"), control.data() ?? {});
    const history = await tx.get(
      store.collection("contentRevisions").where("contentId", "==", row.contentId),
    );
    const latest = history.docs
      .filter((d) => !d.get("discarded") && !d.get("supersededBy"))
      .sort((a, b) => b.get("revisionNumber") - a.get("revisionNumber"))[0]!;
    if (!latest || (operation !== "history" && latest.id !== revisionId)) throw stale();
    const now = FieldValue.serverTimestamp();
    const reset = {
      status: "draft",
      updatedAt: now,
      reviewedAt: null,
      reviewedBy: null,
      submittedAt: null,
      reviewComment: null,
      selfReviewOverride: false,
      reviewerUid: null,
      lastMutationId: null,
    };
    if (operation === "withdraw") {
      if (!["submitted", "under_review"].includes(status)) throw stale();
      tx.update(snap.ref, {
        ...reset,
        previousReview: {
          submittedAt: row.submittedAt ?? null,
          reviewerUid: row.reviewerUid ?? null,
          reviewComment: row.reviewComment ?? null,
        },
      });
      await recordAction(tx, caller, "content_withdraw", row, null, {
        previousStatus: status,
        submittedAt: row.submittedAt ?? null,
        reviewerUid: row.reviewerUid ?? null,
      });
      return { revisionId, status: "draft" };
    }
    if (operation === "history") {
      await authorizeWrite(tx, caller, latest.data());
      if (openStatus(latest.get("status")))
        throw failedPrecondition("An open revision already exists.");
    } else if (
      operation === "restore"
        ? status !== "archived"
        : !["approved", "published", "unpublished"].includes(status)
    )
      throw stale();
    const number = Math.max(...history.docs.map((d) => Number(d.get("revisionNumber")))) + 1;
    const id = row.contentId + "-r" + number;
    const key =
      row.type === "question" ? await tx.get(store.doc("questionKeys/" + revisionId)) : null;
    if (key && !key.exists) throw failedPrecondition("Missing question key.");
    await checkQuestion(tx, String(row.curriculumId), row.statementHash, String(row.contentId));
    const copy = {
      ...row,
      ...reset,
      revisionId: id,
      revisionNumber: number,
      supersedesRevisionId: revisionId,
      editedBy: caller.uid,
      authorUids: [
        ...new Set([...(Array.isArray(row.authorUids) ? row.authorUids : []), caller.uid]),
      ],
      createdAt: now,
      creationDigest: null,
      editDigest: null,
      supersededBy: null,
      discarded: false,
      publishedAt: null,
      publishedBy: null,
      publicationMethod: null,
      unpublishedAt: null,
      unpublishedBy: null,
      unpublishReason: null,
      changeSummary: null,
    };
    if (operation === "revise" && status === "approved" && !row.publishedAt)
      tx.update(snap.ref, { supersededBy: id });
    tx.create(store.doc("contentRevisions/" + id), copy);
    if (key)
      tx.create(store.doc("questionKeys/" + id), { ...key.data(), revisionId: id, createdAt: now });
    await recordAction(tx, caller, "content_" + operation, copy, null, {
      sourceRevisionId: revisionId,
    });
    return { revisionId: id, status: "draft" };
  });
});

// Re-exported for limits documentation/tests.
export { ASSET_LIMITS };
