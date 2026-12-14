import { FieldValue } from "firebase-admin/firestore";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import { requireAdmin } from "../admin/admin";
import { hasPermission } from "../admin/permissions";
import {
  alreadyExists,
  auditInTx,
  failedPrecondition,
  isoOf,
  loadCmsCaller,
  loadCurriculumRef,
} from "./shared";

/**
 * Chapter & topic management (Phase 5C). Writes require `content.write`
 * (super-admin/editor) exactly like the 5B structure managers; reads allow
 * `content.read` roles plus active contributors/reviewers (needed for CMS
 * selectors). Shapes stay compatible with seeded chapters/topics
 * (`title/descr {en,hi}`, `order`, curriculum refs); CMS docs add `code`,
 * `chapterNumber`, `objectives`. No hard deletes.
 */

const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{1,63}$/, "must be a lowercase slug");

const localized = (max: number) => z.string().trim().min(1).max(max);

const chapterInput = z.object({
  code: slug,
  curriculumId: z.string().trim().min(1).max(200),
  // Phase 5J.2 backward-compatible extension: chapters already carry a
  // `subjectId` (seeded shape); multi-subject curricula need the caller —
  // who selected a subject node in the Curriculum Explorer — to say which
  // subject a new chapter belongs to. Optional for existing clients and
  // validated server-side against the curriculum's subject list.
  subjectId: z.string().trim().min(1).max(200).optional(),
  titleEn: localized(200),
  titleHi: localized(200),
  descriptionEn: z.string().trim().max(1000).optional(),
  descriptionHi: z.string().trim().max(1000).optional(),
  chapterNumber: z.number().int().min(1).max(200),
  objectivesEn: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  objectivesHi: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  prerequisites: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
  estimatedMinutes: z.number().int().min(0).max(100_000).optional(),
});

const chapterUpdate = chapterInput
  .omit({ curriculumId: true })
  .extend({ id: z.string().trim().min(1).max(300) })
  .partial()
  .required({ id: true });

const topicInput = z.object({
  code: slug,
  chapterId: z.string().trim().min(1).max(300),
  titleEn: localized(200),
  titleHi: localized(200),
  descriptionEn: z.string().trim().max(1000).optional(),
  descriptionHi: z.string().trim().max(1000).optional(),
  objectivesEn: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  objectivesHi: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  order: z.number().int().min(1).max(10_000),
  estimatedMinutes: z.number().int().min(0).max(100_000).optional(),
  difficulty: z.enum(["foundation", "intermediate", "advanced"]).optional(),
});

const topicUpdate = topicInput
  .omit({ chapterId: true })
  .extend({ id: z.string().trim().min(1).max(300) })
  .partial()
  .required({ id: true });

const listInput = z.object({
  curriculumId: z.string().trim().min(1).max(200).optional(),
  chapterId: z.string().trim().min(1).max(300).optional(),
  status: z.string().trim().max(40).optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  // Nullable: callable transports serialize undefined cursors as null.
  cursor: z.string().trim().max(64).nullable().optional(),
});

async function requireChapterReader(request: CallableRequest): Promise<void> {
  const caller = await loadCmsCaller(request);
  if (
    hasPermission(caller.role, "content.read") ||
    caller.role === "contributor" ||
    caller.role === "reviewer"
  ) {
    return;
  }
  throw permissionDenied("This account cannot read curriculum structure.");
}

function projectChapter(id: string, d: Record<string, unknown>) {
  const title = (d.title ?? {}) as Record<string, unknown>;
  return {
    id,
    code: typeof d.code === "string" ? d.code : id.split("--").pop() ?? id,
    curriculumId: d.curriculumId ?? null,
    boardId: d.boardId ?? null,
    grade: typeof d.grade === "number" ? d.grade : null,
    subjectId: d.subjectId ?? null,
    titleEn: d.titleEn ?? title.en ?? null,
    titleHi: d.titleHi ?? title.hi ?? null,
    descriptionEn: d.descriptionEn ?? null,
    descriptionHi: d.descriptionHi ?? null,
    chapterNumber: typeof d.chapterNumber === "number" ? d.chapterNumber : d.order ?? null,
    order: typeof d.order === "number" ? d.order : null,
    objectivesEn: Array.isArray(d.objectivesEn) ? d.objectivesEn : [],
    objectivesHi: Array.isArray(d.objectivesHi) ? d.objectivesHi : [],
    prerequisites: Array.isArray(d.prerequisites) ? d.prerequisites : [],
    estimatedMinutes: typeof d.estimatedMinutes === "number" ? d.estimatedMinutes : null,
    status: d.status ?? null,
    visibility: d.visibility ?? null,
    createdByUid: d.createdByUid ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

function projectTopic(id: string, d: Record<string, unknown>) {
  const title = (d.title ?? {}) as Record<string, unknown>;
  return {
    id,
    code: typeof d.code === "string" ? d.code : id.split("--").pop() ?? id,
    chapterId: d.chapterId ?? null,
    curriculumId: d.curriculumId ?? null,
    boardId: d.boardId ?? null,
    grade: typeof d.grade === "number" ? d.grade : null,
    subjectId: d.subjectId ?? null,
    titleEn: d.titleEn ?? title.en ?? null,
    titleHi: d.titleHi ?? title.hi ?? null,
    descriptionEn: d.descriptionEn ?? null,
    descriptionHi: d.descriptionHi ?? null,
    objectivesEn: Array.isArray(d.objectivesEn) ? d.objectivesEn : [],
    objectivesHi: Array.isArray(d.objectivesHi) ? d.objectivesHi : [],
    order: typeof d.order === "number" ? d.order : null,
    estimatedMinutes: typeof d.estimatedMinutes === "number" ? d.estimatedMinutes : null,
    difficulty: d.difficulty ?? null,
    status: d.status ?? null,
    visibility: d.visibility ?? null,
    createdByUid: d.createdByUid ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

async function listStructure(
  collection: "chapters" | "topics",
  filters: { curriculumId?: string; chapterId?: string; status?: string },
  input: z.infer<typeof listInput>,
  project: (id: string, d: Record<string, unknown>) => Record<string, unknown>,
) {
  const store = db();
  // Phase 5J.3 root-cause fix: equality-only query + in-memory sort.
  // where(curriculumId) + orderBy(order) needs a composite index that does
  // not exist on live Spark (FAILED_PRECONDITION in cloud; the emulator
  // never enforces it, which hid the defect during 5J.2 testing).
  let query: FirebaseFirestore.Query = store.collection(collection);
  if (filters.curriculumId) query = query.where("curriculumId", "==", filters.curriculumId);
  if (filters.chapterId) query = query.where("chapterId", "==", filters.chapterId);
  if (input.status) query = query.where("status", "==", input.status);
  const pageSize = Math.min(input.limit ?? 20, 50);
  const snap = await query.limit(500).get();
  let rows = snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  rows.sort((a, b) => {
    const ao = typeof a.data.order === "number" ? a.data.order : 99999;
    const bo = typeof b.data.order === "number" ? b.data.order : 99999;
    if (ao !== bo) return ao - bo;
    const at = String(a.data.titleEn ?? a.data.code ?? a.id);
    const bt = String(b.data.titleEn ?? b.data.code ?? b.id);
    return at.localeCompare(bt) || a.id.localeCompare(b.id);
  });
  if (input.search) {
    const needle = input.search.toLowerCase();
    rows = rows.filter((row) =>
      [row.data.titleEn, row.data.titleHi, row.data.code, row.id]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }
  const offset =
    input.cursor && /^\d+$/.test(input.cursor) ? Number(input.cursor) : 0;
  const page = rows.slice(offset, offset + pageSize);
  return {
    items: page.map((row) => project(row.id, row.data)),
    nextCursor: offset + pageSize < rows.length ? String(offset + pageSize) : null,
  };
}

export const listChapters = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  await requireChapterReader(request);
  const input = parseInput(listInput, request.data ?? {});
  return listStructure(
    "chapters",
    { curriculumId: input.curriculumId },
    input,
    projectChapter,
  );
});

export const listTopics = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  await requireChapterReader(request);
  const input = parseInput(listInput, request.data ?? {});
  return listStructure(
    "topics",
    { curriculumId: input.curriculumId, chapterId: input.chapterId },
    input,
    projectTopic,
  );
});

function assertSubjectInCurriculum(
  curriculum: Awaited<ReturnType<typeof loadCurriculumRef>>,
  subjectId: string | undefined,
): void {
  if (!subjectId) return;
  const allowed =
    curriculum.subjectId === subjectId || curriculum.subjectIds.includes(subjectId);
  // A curriculum with no recorded subjects (legacy) accepts the singular
  // subject only via subjectId above; otherwise the subject must be listed.
  if (!allowed) {
    throw new HttpsError(
      "invalid-argument",
      `Subject ${subjectId} does not belong to curriculum ${curriculum.id}.`,
    );
  }
}

export const createChapter = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(chapterInput, request.data ?? {});
  const store = db();
  const curriculum = await loadCurriculumRef(store, input.curriculumId);
  assertSubjectInCurriculum(curriculum, input.subjectId);
  const id = `${input.curriculumId}--${input.code}`;
  const ref = store.doc(`chapters/${id}`);
  const created = await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) throw alreadyExists(`Chapter code ${input.code}`);
    tx.set(ref, {
      code: input.code,
      curriculumId: curriculum.id,
      boardId: curriculum.boardId,
      grade: curriculum.grade,
      subjectId: input.subjectId ?? curriculum.subjectId,
      title: { en: input.titleEn, hi: input.titleHi },
      titleEn: input.titleEn,
      titleHi: input.titleHi,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      chapterNumber: input.chapterNumber,
      order: input.chapterNumber,
      objectivesEn: input.objectivesEn ?? [],
      objectivesHi: input.objectivesHi ?? [],
      prerequisites: input.prerequisites ?? [],
      estimatedMinutes: input.estimatedMinutes ?? null,
      status: "draft",
      visibility: "private",
      createdByUid: caller.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, "chapter_created", caller.uid, `chapter:${id}`);
    return { id };
  });
  return created;
});

export const updateChapter = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(chapterUpdate, request.data ?? {});
  const store = db();
  const ref = store.doc(`chapters/${input.id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Chapter was not found.");
    if (input.subjectId !== undefined) {
      const current = snap.data() as Record<string, unknown>;
      const curriculumId = String(current.curriculumId ?? "");
      if (curriculumId) {
        const curriculum = await loadCurriculumRef(store, curriculumId);
        assertSubjectInCurriculum(curriculum, input.subjectId);
      }
    }
    const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (input.subjectId !== undefined) patch.subjectId = input.subjectId;
    if (input.titleEn !== undefined) patch.titleEn = input.titleEn;
    if (input.titleHi !== undefined) patch.titleHi = input.titleHi;
    if (input.titleEn !== undefined || input.titleHi !== undefined) {
      const current = snap.data() as Record<string, unknown>;
      patch.title = {
        en: input.titleEn ?? current.titleEn ?? (current.title as Record<string, unknown>)?.en,
        hi: input.titleHi ?? current.titleHi ?? (current.title as Record<string, unknown>)?.hi,
      };
    }
    for (const key of [
      "descriptionEn",
      "descriptionHi",
      "objectivesEn",
      "objectivesHi",
      "prerequisites",
      "estimatedMinutes",
    ] as const) {
      if (input[key] !== undefined) patch[key] = input[key];
    }
    if (input.chapterNumber !== undefined) {
      patch.chapterNumber = input.chapterNumber;
      patch.order = input.chapterNumber;
    }
    tx.update(ref, patch);
    await auditInTx(tx, caller.uid, "chapter_updated", caller.uid, `chapter:${input.id}`);
  });
  return { updated: true };
});

export const archiveChapter = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(z.object({ id: z.string().trim().min(1).max(300) }), request.data ?? {});
  const store = db();
  const activeTopics = await store
    .collection("topics")
    .where("chapterId", "==", input.id)
    .where("status", "!=", "archived")
    .limit(1)
    .get();
  if (!activeTopics.empty) {
    throw failedPrecondition("Archive or move the chapter's active topics first.");
  }
  const ref = store.doc(`chapters/${input.id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Chapter was not found.");
    tx.update(ref, { status: "archived", updatedAt: FieldValue.serverTimestamp() });
    await auditInTx(tx, caller.uid, "chapter_archived", caller.uid, `chapter:${input.id}`);
  });
  return { archived: true };
});

export const restoreChapter = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(z.object({ id: z.string().trim().min(1).max(300) }), request.data ?? {});
  const store = db();
  const ref = store.doc(`chapters/${input.id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Chapter was not found.");
    tx.update(ref, { status: "draft", updatedAt: FieldValue.serverTimestamp() });
    await auditInTx(tx, caller.uid, "chapter_restored", caller.uid, `chapter:${input.id}`);
  });
  return { restored: true };
});

export const createTopic = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(topicInput, request.data ?? {});
  const store = db();
  const chapterRef = store.doc(`chapters/${input.chapterId}`);
  const chapterSnap = await chapterRef.get();
  if (!chapterSnap.exists) {
    throw new HttpsError("not-found", "Chapter was not found.");
  }
  const chapter = chapterSnap.data() as Record<string, unknown>;
  if (chapter.status === "archived") {
    throw failedPrecondition("Cannot add topics to an archived chapter.");
  }
  const curriculumId = String(chapter.curriculumId ?? "");
  const id = `${input.chapterId}--${input.code}`;
  const ref = store.doc(`topics/${id}`);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) throw alreadyExists(`Topic code ${input.code}`);
    tx.set(ref, {
      code: input.code,
      chapterId: input.chapterId,
      curriculumId,
      boardId: chapter.boardId ?? null,
      grade: chapter.grade ?? null,
      subjectId: chapter.subjectId ?? null,
      title: { en: input.titleEn, hi: input.titleHi },
      titleEn: input.titleEn,
      titleHi: input.titleHi,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      objectivesEn: input.objectivesEn ?? [],
      objectivesHi: input.objectivesHi ?? [],
      order: input.order,
      estimatedMinutes: input.estimatedMinutes ?? null,
      difficulty: input.difficulty ?? null,
      status: "draft",
      visibility: "private",
      createdByUid: caller.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, "topic_created", caller.uid, `topic:${id}`);
  });
  return { id };
});

export const updateTopic = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(topicUpdate, request.data ?? {});
  const store = db();
  const ref = store.doc(`topics/${input.id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Topic was not found.");
    const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
    if (input.titleEn !== undefined) patch.titleEn = input.titleEn;
    if (input.titleHi !== undefined) patch.titleHi = input.titleHi;
    if (input.titleEn !== undefined || input.titleHi !== undefined) {
      const current = snap.data() as Record<string, unknown>;
      patch.title = {
        en: input.titleEn ?? current.titleEn ?? (current.title as Record<string, unknown>)?.en,
        hi: input.titleHi ?? current.titleHi ?? (current.title as Record<string, unknown>)?.hi,
      };
    }
    for (const key of [
      "descriptionEn",
      "descriptionHi",
      "objectivesEn",
      "objectivesHi",
      "order",
      "estimatedMinutes",
      "difficulty",
    ] as const) {
      if (input[key] !== undefined) patch[key] = input[key];
    }
    tx.update(ref, patch);
    await auditInTx(tx, caller.uid, "topic_updated", caller.uid, `topic:${input.id}`);
  });
  return { updated: true };
});

async function setTopicStatus(id: string, callerUid: string, status: string, action: string) {
  const store = db();
  const ref = store.doc(`topics/${id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Topic was not found.");
    tx.update(ref, { status, updatedAt: FieldValue.serverTimestamp() });
    await auditInTx(tx, callerUid, action, callerUid, `topic:${id}`);
  });
}

export const archiveTopic = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(z.object({ id: z.string().trim().min(1).max(300) }), request.data ?? {});
  await setTopicStatus(input.id, caller.uid, "archived", "topic_archived");
  return { archived: true };
});

export const restoreTopic = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(z.object({ id: z.string().trim().min(1).max(300) }), request.data ?? {});
  await setTopicStatus(input.id, caller.uid, "draft", "topic_restored");
  return { restored: true };
});
