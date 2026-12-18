import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { onCall, type CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { invalidArgument, notFound } from "../../utils/errors";
import { db, writeAudit } from "../accounts/provisioning";
import { requireAdmin } from "../admin/admin";

/**
 * Curriculum structure callables (Phase 5B, emulator-only).
 *
 * Boards, grade configurations, streams, subjects and curriculum
 * relationships on the EXISTING collections (seeded shapes preserved and
 * extended backward-compatibly). Writes require `content.write`
 * (super-admin/editor); reads require `content.read`. No hard deletes:
 * archive/restore only, with dependency guards. All mutations are
 * transactional, use stable slug identifiers, and write audit entries.
 */

const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{1,63}$/, "must be a lowercase slug");

const localizedName = { nameEn: z.string().trim().min(1).max(200), nameHi: z.string().trim().min(1).max(200) };
const localizedOptional = {
  descriptionEn: z.string().trim().max(1000).optional(),
  descriptionHi: z.string().trim().max(1000).optional(),
};

function alreadyExists(what: string): HttpsError {
  return new HttpsError("already-exists", `${what} already exists.`);
}

function failedPrecondition(message: string): HttpsError {
  return new HttpsError("failed-precondition", message);
}

async function audit(
  tx: FirebaseFirestore.Transaction,
  callerUid: string,
  action: string,
  subjectUid: string,
  source: string,
): Promise<void> {
  await writeAudit(tx, { action, actorUid: callerUid, subjectUid, source });
}

function createdAtMs(data: Record<string, unknown>): number {
  const value = data.createdAt as { toDate?: () => Date; seconds?: number } | undefined;
  if (value?.toDate) return value.toDate().getTime();
  if (typeof value?.seconds === "number") return value.seconds * 1000;
  return 0;
}

/**
 * Offset/date continuation over an in-memory sorted list. Numeric cursors
 * are offsets (new); ISO-date cursors (legacy) continue after that instant.
 */
export function paginateRows<T>(
  rows: readonly T[],
  cursorIn: string | null | undefined,
  pageSize: number,
  getCreatedMs: (row: T) => number,
): { page: T[]; nextCursor: string | null } {
  // Callable transports serialize `undefined` as null; normalize here.
  const cursor = cursorIn ?? undefined;
  let offset = 0;
  if (cursor) {
    if (/^\d+$/.test(cursor)) {
      offset = Number(cursor);
    } else {
      const when = Date.parse(cursor);
      if (!Number.isNaN(when)) {
        const idx = rows.findIndex((row) => getCreatedMs(row) < when);
        offset = idx === -1 ? rows.length : idx;
      }
    }
  }
  const page = rows.slice(offset, offset + pageSize);
  const nextCursor =
    offset + pageSize < rows.length ? String(offset + pageSize) : null;
  return { page: [...page], nextCursor };
}

async function listPaged(
  request: CallableRequest,
  collection: string,
  input: { limit?: number; cursor?: string | null; status?: string },
  project: (id: string, data: Record<string, unknown>) => Record<string, unknown>,
  search?: (data: Record<string, unknown>) => boolean,
): Promise<{ items: Record<string, unknown>[]; nextCursor: string | null }> {
  await requireAdmin(request, "content.read");
  const store = db();
  // Phase 5J.3 root-cause fix: equality-only queries + in-memory sort.
  // `where(...) + orderBy(different field)` requires a composite index that
  // does not exist on the live Spark database, so branch reads failed with
  // FAILED_PRECONDITION (the emulator never enforces this). Bounded fetch
  // (500) keeps admin lists safe; clients paginate via nextCursor.
  let query: FirebaseFirestore.Query = store.collection(collection);
  if (input.status) query = query.where("status", "==", input.status);
  const pageSize = Math.min(input.limit ?? 20, 50);
  const snap = await query.limit(500).get();
  const all = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
    .sort((a, b) => createdAtMs(b.data) - createdAtMs(a.data) || a.id.localeCompare(b.id));
  const filtered = search ? all.filter((entry) => search(entry.data)) : all;
  const { page, nextCursor } = paginateRows(filtered, input.cursor, pageSize, (row) =>
    createdAtMs(row.data),
  );
  return {
    items: page.map((entry) => project(entry.id, entry.data)),
    nextCursor,
  };
}

function isoOf(value: unknown): string | null {
  if (value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function projectBoard(id: string, d: Record<string, unknown>): Record<string, unknown> {
  const nameObj = (d.name ?? {}) as Record<string, unknown>;
  return {
    id,
    code: typeof d.code === "string" ? d.code : id,
    nameEn: typeof d.nameEn === "string" ? d.nameEn : typeof nameObj.en === "string" ? nameObj.en : d.name ?? null,
    nameHi: typeof d.nameHi === "string" ? d.nameHi : typeof nameObj.hi === "string" ? nameObj.hi : null,
    shortName: d.shortName ?? null,
    descriptionEn: d.descriptionEn ?? null,
    descriptionHi: d.descriptionHi ?? null,
    category: d.category ?? null,
    region: d.region ?? null,
    isEnabled: d.isEnabled === true,
    status: d.status ?? null,
    visibility: d.visibility ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

function projectStream(id: string, d: Record<string, unknown>): Record<string, unknown> {
  return {
    id,
    code: typeof d.code === "string" ? d.code : id,
    nameEn: d.nameEn ?? null,
    nameHi: d.nameHi ?? null,
    descriptionEn: d.descriptionEn ?? null,
    descriptionHi: d.descriptionHi ?? null,
    sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : null,
    status: d.status ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

function projectSubject(id: string, d: Record<string, unknown>): Record<string, unknown> {
  const nameObj = (d.name ?? {}) as Record<string, unknown>;
  return {
    id,
    code: typeof d.code === "string" ? d.code : typeof d.slug === "string" ? d.slug : id,
    nameEn: typeof d.nameEn === "string" ? d.nameEn : typeof nameObj.en === "string" ? nameObj.en : null,
    nameHi: typeof d.nameHi === "string" ? d.nameHi : typeof nameObj.hi === "string" ? nameObj.hi : null,
    descriptionEn: d.descriptionEn ?? null,
    descriptionHi: d.descriptionHi ?? null,
    boardId: d.boardId ?? null,
    sortOrder: typeof d.order === "number" ? d.order : typeof d.sortOrder === "number" ? d.sortOrder : null,
    status: d.status ?? null,
    visibility: d.visibility ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

function projectGradeConfig(id: string, d: Record<string, unknown>): Record<string, unknown> {
  return {
    id,
    boardId: d.boardId ?? null,
    grade: d.grade ?? null,
    displayOrder: d.displayOrder ?? null,
    labelEn: d.labelEn ?? null,
    labelHi: d.labelHi ?? null,
    streamIds: Array.isArray(d.streamIds) ? d.streamIds : [],
    status: d.status!=="archived"&&(d.active===false||d.isActive===false)?"inactive":d.status??null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

function projectCurriculum(id: string, d: Record<string, unknown>): Record<string, unknown> {
  const titleObj = (d.title ?? {}) as Record<string, unknown>;
  return {
    id,
    boardId: d.boardId ?? null,
    grade: d.grade ?? null,
    streamId: d.streamId ?? null,
    academicYear: d.academicYear ?? null,
    version: d.version ?? null,
    titleEn: typeof titleObj.en === "string" ? titleObj.en : null,
    titleHi: typeof titleObj.hi === "string" ? titleObj.hi : null,
    subjectIds: Array.isArray(d.subjectIds) ? d.subjectIds : [],
    status: d.status ?? null,
    visibility: d.visibility ?? null,
    createdAt: isoOf(d.createdAt),
    updatedAt: isoOf(d.updatedAt),
  };
}

const listSchema = z
  .object({
    status: z.string().optional(),
    search: z.string().trim().max(100).optional(),
    limit: z.number().int().min(1).max(50).optional(),
    // Nullable: callable transports serialize undefined cursors as null.
    cursor: z.string().nullable().optional(),
  })
  .strict();

function searchPredicate(search: string | undefined, fields: string[]): ((d: Record<string, unknown>) => boolean) | undefined {
  if (!search) return undefined;
  const needle = search.toLowerCase();
  return (d) =>
    fields.some((f) => typeof d[f] === "string" && (d[f] as string).toLowerCase().includes(needle));
}

export const listBoards = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(listSchema, request.data ?? {});
  const items = await listPaged(request, "boards", input, projectBoard, searchPredicate(input.search, ["name", "shortName", "nameEn", "nameHi"]));
  return { boards: items.items, nextCursor: items.nextCursor };
});

const boardCreateSchema = z
  .object({
    code: slug,
    ...localizedName,
    shortName: z.string().trim().min(1).max(40),
    descriptionEn: z.string().trim().max(1000).optional(),
    descriptionHi: z.string().trim().max(1000).optional(),
    category: z.enum(["central", "state", "other"]),
    region: z.string().trim().max(100).nullable().optional(),
    isEnabled: z.boolean().optional(),
  })
  .strict();

export const createBoard = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(boardCreateSchema, request.data);
  const store = db();
  const ref = store.doc(`boards/${input.code}`);
  const now = FieldValue.serverTimestamp();
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) throw alreadyExists(`Board ${input.code}`);
    tx.set(ref, {
      code: input.code,
      name: input.nameEn,
      nameEn: input.nameEn,
      nameHi: input.nameHi,
      shortName: input.shortName,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      category: input.category,
      region: input.region ?? null,
      isEnabled: input.isEnabled ?? false,
      status: "draft",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    await audit(tx, caller.uid, "curriculum_board_created", input.code, "createBoard");
  });
  return { id: input.code, created: true };
});

const boardUpdateSchema = z
  .object({
    id: slug,
    nameEn: z.string().trim().min(1).max(200).optional(),
    nameHi: z.string().trim().min(1).max(200).optional(),
    shortName: z.string().trim().min(1).max(40).optional(),
    descriptionEn: z.string().trim().max(1000).nullable().optional(),
    descriptionHi: z.string().trim().max(1000).nullable().optional(),
    category: z.enum(["central", "state", "other"]).optional(),
    region: z.string().trim().max(100).nullable().optional(),
    isEnabled: z.boolean().optional(),
    status: z.enum(["draft", "published"]).optional(),
    visibility: z.enum(["private", "public"]).optional(),
  })
  .strict();

export const updateBoard = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(boardUpdateSchema, request.data);
  const store = db();
  const ref = store.doc(`boards/${input.id}`);
  const patch: Record<string, unknown> = { ...input }; delete patch.id;
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Board not found.");
    const current = snap.data() as Record<string, unknown>;
    if (current.status === "archived") {
      throw failedPrecondition("Restore an archived board before editing it.");
    }
    const update: Record<string, unknown> = { ...patch, updatedAt: FieldValue.serverTimestamp() };
    if (patch.nameEn) update.name = patch.nameEn;
    tx.update(ref, update);
    await audit(tx, caller.uid, "curriculum_board_updated", input.id, "updateBoard");
  });
  return { id: input.id, updated: true };
});

const idSchema = z.object({ id: z.string().trim().min(1).max(200) }).strict();

async function archiveRecord(collection: string, id: string, callerUid: string, source: string, guard?: (tx: FirebaseFirestore.Transaction, store: Firestore) => Promise<void>): Promise<void> {
  const store = db();
  const ref = store.doc(`${collection}/${id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Record not found.");
    if (guard) await guard(tx, store);
    tx.update(ref, { status: "archived", updatedAt: FieldValue.serverTimestamp() });
    await audit(tx, callerUid, `${source}_archived`, id, source);
  });
}

async function restoreRecord(collection: string, id: string, callerUid: string, source: string, restoredStatus: string): Promise<void> {
  const store = db();
  const ref = store.doc(`${collection}/${id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Record not found.");
    const data = snap.data() as Record<string, unknown>;
    if (data.status !== "archived") {
      throw failedPrecondition("Only archived records can be restored.");
    }
    tx.update(ref, { status: restoredStatus, updatedAt: FieldValue.serverTimestamp() });
    await audit(tx, callerUid, `${source}_restored`, id, source);
  });
}

async function assertNoActiveCurricula(
  tx: FirebaseFirestore.Transaction,
  store: Firestore,
  queryFactory: () => FirebaseFirestore.Query,
  message: string,
): Promise<void> {
  const snap = await tx.get(queryFactory());
  const hasActive = snap.docs.some(
    (d) => (d.data() as { status?: string }).status !== "archived",
  );
  if (hasActive) throw failedPrecondition(message);
  void store;
}

export const archiveBoard = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await archiveRecord("boards", id, caller.uid, "archiveBoard", async (tx, store) => {
    await assertNoActiveCurricula(
      tx,
      store,
      () => store.collection("curricula").where("boardId", "==", id).limit(10),
      "Board has active curricula. Archive those curricula first.",
    );
  });
  return { id, archived: true };
});

export const restoreBoard = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await restoreRecord("boards", id, caller.uid, "restoreBoard", "draft");
  return { id, restored: true };
});

// ---- Streams ----

const streamCreateSchema = z
  .object({
    code: slug,
    ...localizedName,
    ...localizedOptional,
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

const streamUpdateSchema = z
  .object({
    id: slug,
    nameEn: z.string().trim().min(1).max(200).optional(),
    nameHi: z.string().trim().min(1).max(200).optional(),
    descriptionEn: z.string().trim().max(1000).nullable().optional(),
    descriptionHi: z.string().trim().max(1000).nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const listStreams = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(listSchema, request.data ?? {});
  const items = await listPaged(request, "streams", input, projectStream, searchPredicate(input.search, ["nameEn", "nameHi", "code"]));
  items.items.sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
  return { streams: items.items, nextCursor: items.nextCursor };
});

export const createStream = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(streamCreateSchema, request.data);
  const store = db();
  const ref = store.doc(`streams/${input.code}`);
  const now = FieldValue.serverTimestamp();
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) throw alreadyExists(`Stream ${input.code}`);
    tx.set(ref, {
      code: input.code,
      nameEn: input.nameEn,
      nameHi: input.nameHi,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      sortOrder: input.sortOrder ?? 0,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await audit(tx, caller.uid, "curriculum_stream_created", input.code, "createStream");
  });
  return { id: input.code, created: true };
});

export const updateStream = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(streamUpdateSchema, request.data);
  const store = db();
  const ref = store.doc(`streams/${input.id}`);
  const patch: Record<string, unknown> = { ...input }; delete patch.id;
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Stream not found.");
    if ((snap.data() as { status?: string }).status === "archived") {
      throw failedPrecondition("Restore an archived stream before editing it.");
    }
    tx.update(ref, { ...patch, updatedAt: FieldValue.serverTimestamp() });
    await audit(tx, caller.uid, "curriculum_stream_updated", input.id, "updateStream");
  });
  return { id: input.id, updated: true };
});

export const archiveStream = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await archiveRecord("streams", id, caller.uid, "archiveStream", async (tx, store) => {
    await assertNoActiveCurricula(
      tx,
      store,
      () => store.collection("gradeConfigs").where("streamIds", "array-contains", id).limit(10),
      "Stream is referenced by grade configurations. Remove it there first.",
    );
    await assertNoActiveCurricula(
      tx,
      store,
      () => store.collection("curricula").where("streamId", "==", id).limit(10),
      "Stream is referenced by active curricula. Archive those first.",
    );
  });
  return { id, archived: true };
});

export const restoreStream = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await restoreRecord("streams", id, caller.uid, "restoreStream", "active");
  return { id, restored: true };
});

// ---- Subjects ----

const subjectCreateSchema = z
  .object({
    code: slug,
    ...localizedName,
    ...localizedOptional,
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

const subjectUpdateSchema = z
  .object({
    id: slug,
    nameEn: z.string().trim().min(1).max(200).optional(),
    nameHi: z.string().trim().min(1).max(200).optional(),
    descriptionEn: z.string().trim().max(1000).nullable().optional(),
    descriptionHi: z.string().trim().max(1000).nullable().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const listSubjects = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(listSchema, request.data ?? {});
  const items = await listPaged(request, "subjects", input, projectSubject, searchPredicate(input.search, ["nameEn", "nameHi", "slug", "code"]));
  return { subjects: items.items, nextCursor: items.nextCursor };
});

export const createSubject = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(subjectCreateSchema, request.data);
  const store = db();
  const ref = store.doc(`subjects/${input.code}`);
  const now = FieldValue.serverTimestamp();
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) throw alreadyExists(`Subject ${input.code}`);
    tx.set(ref, {
      code: input.code,
      slug: input.code,
      name: { en: input.nameEn, hi: input.nameHi },
      nameEn: input.nameEn,
      nameHi: input.nameHi,
      descriptionEn: input.descriptionEn ?? null,
      descriptionHi: input.descriptionHi ?? null,
      boardId: null,
      order: input.sortOrder ?? 0,
      sortOrder: input.sortOrder ?? 0,
      status: "draft",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    await audit(tx, caller.uid, "curriculum_subject_created", input.code, "createSubject");
  });
  return { id: input.code, created: true };
});

export const updateSubject = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(subjectUpdateSchema, request.data);
  const store = db();
  const ref = store.doc(`subjects/${input.id}`);
  const patch: Record<string, unknown> = { ...input }; delete patch.id;
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Subject not found.");
    const current = snap.data() as Record<string, unknown>;
    if (current.status === "archived") {
      throw failedPrecondition("Restore an archived subject before editing it.");
    }
    const update: Record<string, unknown> = { ...patch, updatedAt: FieldValue.serverTimestamp() };
    if (patch.sortOrder !== undefined) update.order = patch.sortOrder;
    if (patch.nameEn !== undefined || patch.nameHi !== undefined) {
      const nameObj = (current.name ?? {}) as Record<string, unknown>;
      update.name = {
        en: patch.nameEn ?? nameObj.en ?? current.nameEn ?? null,
        hi: patch.nameHi ?? nameObj.hi ?? current.nameHi ?? null,
      };
    }
    tx.update(ref, update);
    await audit(tx, caller.uid, "curriculum_subject_updated", input.id, "updateSubject");
  });
  return { id: input.id, updated: true };
});

export const archiveSubject = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await archiveRecord("subjects", id, caller.uid, "archiveSubject", async (tx, store) => {
    await assertNoActiveCurricula(
      tx,
      store,
      () => store.collection("curricula").where("subjectIds", "array-contains", id).limit(10),
      "Subject is referenced by active curricula. Archive those first.",
    );
  });
  return { id, archived: true };
});

export const restoreSubject = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await restoreRecord("subjects", id, caller.uid, "restoreSubject", "draft");
  return { id, restored: true };
});

// ---- Grade configurations ----

function gradeConfigId(boardId: string, grade: number): string {
  return `${boardId}_g${grade}`;
}

const gradeConfigCreateSchema = z
  .object({
    boardId: slug,
    grade: z.number().int().min(1).max(12),
    displayOrder: z.number().int().min(0).max(1000).optional(),
    labelEn: z.string().trim().max(100).optional(),
    labelHi: z.string().trim().max(100).optional(),
    streamIds: z.array(slug).max(10).optional(),
  })
  .strict();

const gradeConfigUpdateSchema = z
  .object({
    boardId: slug,
    grade: z.number().int().min(1).max(12),
    displayOrder: z.number().int().min(0).max(1000).optional(),
    labelEn: z.string().trim().max(100).nullable().optional(),
    labelHi: z.string().trim().max(100).nullable().optional(),
    streamIds: z.array(slug).max(10).optional(),
  })
  .strict();

const listGradeConfigsSchema = z
  .object({
    boardId: slug.optional(),
    status: z.string().optional(),
    limit: z.number().int().min(1).max(50).optional(),
    // Nullable: callable transports serialize undefined cursors as null.
    cursor: z.string().nullable().optional(),
  })
  .strict();

export const listGradeConfigs = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(listGradeConfigsSchema, request.data ?? {});
  const store = db();
  await requireAdmin(request, "content.read");
  // Equality-only query + in-memory sort (Phase 5J.3: where+orderBy on
  // different fields requires a composite index absent on live Spark).
  let query: FirebaseFirestore.Query = store.collection("gradeConfigs");
  if (input.boardId) query = query.where("boardId", "==", input.boardId);
  if (input.status) query = query.where("status", "==", input.status);
  const pageSize = Math.min(input.limit ?? 20, 50);
  const snap = await query.limit(500).get();
  const rows = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
    .sort((a, b) => {
      const ao = typeof a.data.displayOrder === "number" ? a.data.displayOrder : a.data.grade ?? 9999;
      const bo = typeof b.data.displayOrder === "number" ? b.data.displayOrder : b.data.grade ?? 9999;
      return Number(ao) - Number(bo) || createdAtMs(b.data) - createdAtMs(a.data);
    });
  const { page, nextCursor } = paginateRows(rows, input.cursor, pageSize, (row) =>
    createdAtMs(row.data),
  );
  return {
    gradeConfigs: page.map((entry) => projectGradeConfig(entry.id, entry.data)),
    nextCursor,
  };
});

async function assertStreamsExist(
  tx: FirebaseFirestore.Transaction,
  streamIds: readonly string[] | undefined,
): Promise<void> {
  if (!streamIds || streamIds.length === 0) return;
  const store = db();
  const snaps = await tx.getAll(...streamIds.map((id) => store.doc(`streams/${id}`)));
  for (const [index, snap] of snaps.entries()) {
    if (!snap.exists) {
      throw invalidArgument(`Unknown stream: ${streamIds[index]}`);
    }
    if ((snap.data() as { status?: string }).status === "archived") {
      throw failedPrecondition(`Stream ${streamIds[index]} is archived.`);
    }
  }
}

export const createGradeConfig = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(gradeConfigCreateSchema, request.data);
  const store = db();
  const id = gradeConfigId(input.boardId, input.grade);
  const ref = store.doc(`gradeConfigs/${id}`);
  const now = FieldValue.serverTimestamp();
  await store.runTransaction(async (tx) => {
    const boardSnap = await tx.get(store.doc(`boards/${input.boardId}`));
    if (!boardSnap.exists) throw invalidArgument(`Unknown board: ${input.boardId}`);
    if(["inactive","archived","disabled"].includes(boardSnap.get("status")) || boardSnap.get("active")===false||boardSnap.get("isActive")===false) throw failedPrecondition("Board is inactive.");
    const matching=await tx.get(store.collection("gradeConfigs").where("boardId","==",input.boardId).where("grade","==",input.grade).limit(1));
    if(!matching.empty)throw alreadyExists("Board class configuration");
    await assertStreamsExist(tx, input.streamIds);
    const snap = await tx.get(ref);
    if (snap.exists) throw alreadyExists(`Grade configuration ${id}`);
    tx.set(ref, {
      boardId: input.boardId,
      grade: input.grade,
      displayOrder: input.displayOrder ?? input.grade,
      labelEn: input.labelEn ?? null,
      labelHi: input.labelHi ?? null,
      streamIds: input.streamIds ?? [],
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await audit(tx, caller.uid, "curriculum_grade_config_created", id, "createGradeConfig");
  });
  return { id, created: true };
});

export const updateGradeConfig = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(gradeConfigUpdateSchema, request.data);
  const store = db();
  const matches=await store.collection("gradeConfigs").where("boardId","==",input.boardId).where("grade","==",input.grade).limit(2).get();
  if(matches.size>1) throw failedPrecondition("Resolve duplicate class records before editing.");
  const id=matches.docs[0]?.id??gradeConfigId(input.boardId,input.grade);
  const ref = store.doc(`gradeConfigs/${id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Grade configuration not found.");
    if ((snap.data() as { status?: string }).status === "archived") {
      throw failedPrecondition("Restore an archived grade configuration before editing it.");
    }
    await assertStreamsExist(tx, input.streamIds);
    const patch: Record<string, unknown> = { ...input }; delete patch.boardId; delete patch.grade;
    tx.update(ref, { ...patch, updatedAt: FieldValue.serverTimestamp() });
    await audit(tx, caller.uid, "curriculum_grade_config_updated", id, "updateGradeConfig");
  });
  return { id, updated: true };
});

export const archiveGradeConfig = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await archiveRecord("gradeConfigs", id, caller.uid, "archiveGradeConfig", async (tx, store) => {
    const snap = await tx.get(store.doc(`gradeConfigs/${id}`));
    if (snap.exists) {
      const data = snap.data() as { boardId?: string; grade?: number };
      await assertNoActiveCurricula(
        tx,
        store,
        () =>
          store
            .collection("curricula")
            .where("boardId", "==", data.boardId)
            .where("grade", "==", data.grade)
            .limit(10),
        "Grade configuration has active curricula. Archive those first.",
      );
    }
  });
  return { id, archived: true };
});

export const restoreGradeConfig = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await restoreRecord("gradeConfigs", id, caller.uid, "restoreGradeConfig", "active");
  return { id, restored: true };
});

// ---- Curricula (relationships) ----

function curriculumDocId(input: {
  boardId: string;
  grade: number;
  streamId?: string | null;
  academicYear: string;
  version: string;
}): string {
  const versionSlug = input.version.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `curr_${input.boardId}_g${input.grade}_${input.streamId ?? "common"}_${input.academicYear}_${versionSlug}`;
}

const curriculumCreateSchema = z
  .object({
    boardId: slug,
    grade: z.number().int().min(1).max(12),
    streamId: slug.nullable().optional(),
    academicYear: z.string().trim().regex(/^\d{4}-\d{4}$/),
    version: z.string().trim().min(1).max(40),
    titleEn: z.string().trim().min(1).max(300),
    titleHi: z.string().trim().min(1).max(300),
    descriptionEn: z.string().trim().max(1000).optional(),
    descriptionHi: z.string().trim().max(1000).optional(),
    subjectIds: z.array(z.string().trim().min(1).max(200)).min(1).max(50),
  })
  .strict();

const curriculumUpdateSchema = z
  .object({
    id: z.string().trim().min(1).max(300),
    titleEn: z.string().trim().min(1).max(300).optional(),
    titleHi: z.string().trim().min(1).max(300).optional(),
    descriptionEn: z.string().trim().max(1000).nullable().optional(),
    descriptionHi: z.string().trim().max(1000).nullable().optional(),
    subjectIds: z.array(z.string().trim().min(1).max(200)).min(1).max(50).optional(),
    status: z.enum(["draft", "in_review", "published", "approved"]).optional(),
    visibility: z.enum(["private", "public"]).optional(),
  })
  .strict();

const listCurriculaSchema = z
  .object({
    boardId: slug.optional(),
    grade: z.number().int().min(1).max(12).optional(),
    subjectId: z.string().trim().min(1).max(200).optional(),
    status: z.string().optional(),
    limit: z.number().int().min(1).max(50).optional(),
    // Nullable: callable transports serialize undefined cursors as null.
    cursor: z.string().nullable().optional(),
  })
  .strict();

export const listCurricula = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const input = parseInput(listCurriculaSchema, request.data ?? {});
  await requireAdmin(request, "content.read");
  const store = db();
  // Equality-only query + in-memory sort (Phase 5J.3 composite-index fix).
  let query: FirebaseFirestore.Query = store.collection("curricula");
  if (input.boardId) query = query.where("boardId", "==", input.boardId);
  if (input.grade !== undefined) query = query.where("grade", "==", input.grade);
  if (input.subjectId) query = query.where("subjectIds", "array-contains", input.subjectId);
  if (input.status) query = query.where("status", "==", input.status);
  const pageSize = Math.min(input.limit ?? 20, 50);
  const snap = await query.limit(500).get();
  const rows = snap.docs
    .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
    .sort((a, b) => createdAtMs(b.data) - createdAtMs(a.data) || a.id.localeCompare(b.id));
  const { page, nextCursor } = paginateRows(rows, input.cursor, pageSize, (row) =>
    createdAtMs(row.data),
  );
  return {
    curricula: page.map((entry) => projectCurriculum(entry.id, entry.data)),
    nextCursor,
  };
});

export const createCurriculum = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(curriculumCreateSchema, request.data);
  if (input.grade >= 11 && !input.streamId) {
    throw invalidArgument("streamId is required for Classes 11-12 curricula.");
  }
  if (input.grade <= 10 && input.streamId) {
    throw invalidArgument("streamId applies only to Classes 11-12.");
  }
  const store = db();
  const id = curriculumDocId(input);
  const ref = store.doc(`curricula/${id}`);
  const now = FieldValue.serverTimestamp();
  await store.runTransaction(async (tx) => {
    const boardSnap = await tx.get(store.doc(`boards/${input.boardId}`));
    if (!boardSnap.exists) throw invalidArgument(`Unknown board: ${input.boardId}`);
    if ((boardSnap.data() as { status?: string }).status === "archived") {
      throw failedPrecondition("Board is archived.");
    }
    const subjectSnaps = await tx.getAll(
      ...input.subjectIds.map((subjectId) => store.doc(`subjects/${subjectId}`)),
    );
    for (const [index, snap] of subjectSnaps.entries()) {
      if (!snap.exists) throw invalidArgument(`Unknown subject: ${input.subjectIds[index]}`);
      if ((snap.data() as { status?: string }).status === "archived") {
        throw failedPrecondition(`Subject ${input.subjectIds[index]} is archived.`);
      }
    }
    if (input.streamId) {
      const streamSnap = await tx.get(store.doc(`streams/${input.streamId}`));
      if (!streamSnap.exists) throw invalidArgument(`Unknown stream: ${input.streamId}`);
      if ((streamSnap.data() as { status?: string }).status === "archived") {
        throw failedPrecondition("Stream is archived.");
      }
    }
    const snap = await tx.get(ref);
    if (snap.exists) throw alreadyExists(`Curriculum ${id}`);
    tx.set(ref, {
      boardId: input.boardId,
      grade: input.grade,
      streamId: input.streamId ?? null,
      academicYear: input.academicYear,
      version: input.version,
      title: { en: input.titleEn, hi: input.titleHi },
      description: {
        en: input.descriptionEn ?? null,
        hi: input.descriptionHi ?? null,
      },
      subjectIds: input.subjectIds,
      status: "draft",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    });
    await audit(tx, caller.uid, "curriculum_created", id, "createCurriculum");
  });
  return { id, created: true };
});

export const updateCurriculum = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const input = parseInput(curriculumUpdateSchema, request.data);
  const store = db();
  const ref = store.doc(`curricula/${input.id}`);
  await store.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("Curriculum not found.");
    const current = snap.data() as Record<string, unknown>;
    if (current.status === "archived") {
      throw failedPrecondition("Restore an archived curriculum before editing it.");
    }
    if (input.subjectIds) {
      const subjectSnaps = await tx.getAll(
        ...input.subjectIds.map((subjectId) => store.doc(`subjects/${subjectId}`)),
      );
      for (const [index, subjectSnap] of subjectSnaps.entries()) {
        if (!subjectSnap.exists) throw invalidArgument(`Unknown subject: ${input.subjectIds[index]}`);
        if ((subjectSnap.data() as { status?: string }).status === "archived") {
          throw failedPrecondition(`Subject ${input.subjectIds[index]} is archived.`);
        }
      }
    }
    const patch: Record<string, unknown> = { ...input }; delete patch.id;
    const update: Record<string, unknown> = { ...patch, updatedAt: FieldValue.serverTimestamp() };
    if (patch.titleEn !== undefined || patch.titleHi !== undefined) {
      const titleObj = (current.title ?? {}) as Record<string, unknown>;
      update.title = {
        en: patch.titleEn ?? titleObj.en ?? null,
        hi: patch.titleHi ?? titleObj.hi ?? null,
      };
      delete update.titleEn;
      delete update.titleHi;
    }
    if (patch.descriptionEn !== undefined || patch.descriptionHi !== undefined) {
      const descObj = (current.description ?? {}) as Record<string, unknown>;
      update.description = {
        en: patch.descriptionEn ?? descObj.en ?? null,
        hi: patch.descriptionHi ?? descObj.hi ?? null,
      };
      delete update.descriptionEn;
      delete update.descriptionHi;
    }
    tx.update(ref, update);
    await audit(tx, caller.uid, "curriculum_updated", input.id, "updateCurriculum");
  });
  return { id: input.id, updated: true };
});

export const archiveCurriculum = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await archiveRecord("curricula", id, caller.uid, "archiveCurriculum");
  return { id, archived: true };
});

export const restoreCurriculum = onCall({ enforceAppCheck: false, cors: true }, async (request) => {
  const caller = await requireAdmin(request, "content.write");
  const { id } = parseInput(idSchema, request.data);
  await restoreRecord("curricula", id, caller.uid, "restoreCurriculum", "draft");
  return { id, restored: true };
});

// ---- Phase 5J.3 composite operations (single-transaction, duplicate-safe) ----

function slugifyServer(name: string): string | null {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
  return slug.length >= 2 ? slug : null;
}

function normalizedName(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function subjectNameOf(data: Record<string, unknown>): string {
  const nameObj = (data.name ?? {}) as Record<string, unknown>;
  return normalizedName(data.nameEn ?? nameObj.en);
}

function defaultAcademicYear(now = new Date()): string {
  const year = now.getFullYear();
  // Indian academic year runs from April.
  return now.getMonth() >= 3 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

const addSubjectSchema = z
  .object({
    boardId: slug,
    grade: z.number().int().min(1).max(12),
    streamId: slug.nullable().optional(),
    subjectNameEn: z.string().trim().min(1).max(200).optional(),
    subjectNameHi: z.string().trim().max(200).nullable().optional(),
    existingSubjectId: z.string().trim().min(1).max(200).optional(),
    academicYear: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/)
      .optional(),
    version: z.string().trim().min(1).max(40).optional(),
  })
  .strict()
  .refine((v) => Boolean(v.existingSubjectId || v.subjectNameEn), {
    message: "subjectNameEn or existingSubjectId is required.",
  });

/**
 * Add a subject to a class/stream scope in ONE transaction: finds-or-creates
 * the catalogue subject (deterministic slug id; reuse on equivalent name)
 * and finds-or-creates/appends the curriculum mapping. No orphan subjects:
 * if the mapping cannot be written the subject is not created either.
 */
export const addSubjectToCurriculum = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await requireAdmin(request, "content.write");
    const input = parseInput(addSubjectSchema, request.data);
    if (input.grade >= 11 && !input.streamId) {
      throw invalidArgument("streamId is required for Classes 11-12.");
    }
    if (input.grade <= 10 && input.streamId) {
      throw invalidArgument("streamId applies only to Classes 11-12.");
    }
    const store = db();
    const streamId = input.streamId ?? null;
    const year = input.academicYear ?? defaultAcademicYear();
    const version = input.version ?? "1";
    const result = await store.runTransaction(async (tx) => {
      const boardSnap = await tx.get(store.doc(`boards/${input.boardId}`));
      if (!boardSnap.exists) throw invalidArgument(`Unknown board: ${input.boardId}`);
      if ((boardSnap.data() as { status?: string }).status === "archived") {
        throw failedPrecondition("Board is archived.");
      }
      if (streamId) {
        const streamSnap = await tx.get(store.doc(`streams/${streamId}`));
        if (!streamSnap.exists) throw invalidArgument(`Unknown stream: ${streamId}`);
        if ((streamSnap.data() as { status?: string }).status === "archived") {
          throw failedPrecondition("Stream is archived.");
        }
      }
      // --- resolve subject (reuse wins over create) ---
      // Firestore transactions require ALL reads before ANY writes, so every
      // decision below is buffered and applied in the write phase at the end.
      let subjectId: string;
      let subjectCreated = false;
      let pendingSubject: { slugId: string; data: Record<string, unknown> } | null = null;
      let curriculumWrite: "create" | "update" | "none" = "none";
      let curriculumCreateData: Record<string, unknown> | null = null;
      const newCurriculumData = (ids: string[]) => ({
        boardId: input.boardId,
        grade: input.grade,
        streamId,
        academicYear: year,
        version,
        title: { en: `Class ${input.grade}`, hi: `Class ${input.grade}` },
        description: { en: null, hi: null },
        subjectIds: ids,
        status: "draft",
        visibility: "private",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      const newSubjectData = () => {
        const slugId = slugifyServer(input.subjectNameEn ?? "");
        if (!slugId) throw invalidArgument("Subject name cannot produce a valid code.");
        return {
          slugId,
          data: {
            code: slugId,
            slug: slugId,
            name: { en: input.subjectNameEn!.trim(), hi: (input.subjectNameHi ?? input.subjectNameEn)!.trim() },
            nameEn: input.subjectNameEn!.trim(),
            nameHi: (input.subjectNameHi ?? input.subjectNameEn)!.trim(),
            descriptionEn: null,
            descriptionHi: null,
            boardId: null,
            order: 0,
            sortOrder: 0,
            status: "draft",
            visibility: "private",
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
        };
      };
      if (input.existingSubjectId) {
        const snap = await tx.get(store.doc(`subjects/${input.existingSubjectId}`));
        if (!snap.exists) throw invalidArgument(`Unknown subject: ${input.existingSubjectId}`);
        if ((snap.data() as { status?: string }).status === "archived") {
          throw failedPrecondition("Subject is archived.");
        }
        subjectId = input.existingSubjectId;
      } else {
        const wanted = normalizedName(input.subjectNameEn);
        const { slugId, data } = newSubjectData();
        const slugSnap = await tx.get(store.doc(`subjects/${slugId}`));
        if (slugSnap.exists) {
          const existing = slugSnap.data() as Record<string, unknown>;
          if ((existing as { status?: string }).status === "archived") {
            throw failedPrecondition("A subject with this code exists but is archived.");
          }
          if (subjectNameOf(existing) !== wanted) {
            throw failedPrecondition(
              `Subject code "${slugId}" already belongs to a different subject. Reuse the existing subject instead of creating a duplicate.`,
            );
          }
          subjectId = slugId;
        } else {
          const byName = await tx.get(
            store.collection("subjects").where("nameEn", "==", input.subjectNameEn!.trim()).limit(5),
          );
          const equivalent = byName.docs.find(
            (d) => subjectNameOf(d.data() as Record<string, unknown>) === wanted,
          );
          if (equivalent) {
            subjectId = equivalent.id;
          } else {
            subjectId = slugId;
            subjectCreated = true;
            pendingSubject = { slugId, data: data as Record<string, unknown> };
          }
        }
      }
      // --- resolve curriculum mapping for the scope ---
      const explicit = Boolean(input.academicYear || input.version);
      let curriculumId: string;
      let curriculumCreated = false;
      let finalSubjectIds: string[] = [];
      if (explicit) {
        curriculumId = curriculumDocId({ boardId: input.boardId, grade: input.grade, streamId, academicYear: year, version });
        const ref = store.doc(`curricula/${curriculumId}`);
        const snap = await tx.get(ref);
        if (snap.exists) {
          const d = snap.data() as Record<string, unknown>;
          if (d.status === "archived") throw failedPrecondition("Curriculum mapping is archived.");
          const current = Array.isArray(d.subjectIds) ? (d.subjectIds as string[]) : [];
          finalSubjectIds = current.includes(subjectId) ? current : [...current, subjectId];
          if (finalSubjectIds.length !== current.length) curriculumWrite = "update";
        } else {
          curriculumCreated = true;
          finalSubjectIds = [subjectId];
          curriculumWrite = "create";
          curriculumCreateData = newCurriculumData(finalSubjectIds);
        }
        void ref;
      } else {
        const scopeSnap = await tx.get(
          store.collection("curricula").where("boardId", "==", input.boardId).where("grade", "==", input.grade).limit(50),
        );
        const candidates = scopeSnap.docs
          .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
          .filter(
            (c) =>
              ((c.data.streamId as string | null | undefined) ?? null) === streamId &&
              c.data.status !== "archived",
          )
          .sort((a, b) => createdAtMs(b.data) - createdAtMs(a.data));
        if (candidates.length > 0) {
          const chosen = candidates[0]!;
          curriculumId = chosen.id;
          const current = Array.isArray(chosen.data.subjectIds) ? (chosen.data.subjectIds as string[]) : [];
          finalSubjectIds = current.includes(subjectId) ? current : [...current, subjectId];
          if (finalSubjectIds.length !== current.length) curriculumWrite = "update";
        } else {
          curriculumId = curriculumDocId({ boardId: input.boardId, grade: input.grade, streamId, academicYear: year, version });
          const ref = store.doc(`curricula/${curriculumId}`);
          const snap = await tx.get(ref);
          if (!snap.exists) {
            curriculumCreated = true;
            finalSubjectIds = [subjectId];
            curriculumWrite = "create";
            curriculumCreateData = newCurriculumData(finalSubjectIds);
          } else {
            const d = snap.data() as Record<string, unknown>;
            if (d.status === "archived") throw failedPrecondition("Curriculum mapping is archived.");
            const current = Array.isArray(d.subjectIds) ? (d.subjectIds as string[]) : [];
            finalSubjectIds = current.includes(subjectId) ? current : [...current, subjectId];
            if (finalSubjectIds.length !== current.length) curriculumWrite = "update";
          }
          void ref;
        }
      }
      // --- write phase (all reads complete) ---
      if (pendingSubject) {
        tx.set(store.doc(`subjects/${pendingSubject.slugId}`), pendingSubject.data);
        await audit(tx, caller.uid, "curriculum_subject_created", pendingSubject.slugId, "addSubjectToCurriculum");
      }
      if (curriculumWrite === "create" && curriculumCreateData) {
        tx.set(store.doc(`curricula/${curriculumId}`), curriculumCreateData);
        await audit(tx, caller.uid, "curriculum_created", curriculumId, "addSubjectToCurriculum");
      } else if (curriculumWrite === "update") {
        tx.update(store.doc(`curricula/${curriculumId}`), {
          subjectIds: finalSubjectIds,
          updatedAt: FieldValue.serverTimestamp(),
        });
        await audit(tx, caller.uid, "curriculum_updated", curriculumId, "addSubjectToCurriculum");
      }
      return { subjectId, curriculumId, subjectCreated, curriculumCreated, subjectIds: finalSubjectIds };
    });
    return result;
  },
);

const associateStreamSchema = z
  .object({
    boardId: slug,
    grade: z.number().int().min(1).max(12),
    streamId: slug.optional(),
    streamNameEn: z.string().trim().min(1).max(200).optional(),
    streamNameHi: z.string().trim().max(200).nullable().optional(),
  })
  .strict()
  .refine((v) => Boolean(v.streamId || v.streamNameEn), {
    message: "streamId or streamNameEn is required.",
  });

/**
 * Explicitly associate (or create+) a stream for a class in ONE transaction:
 * find-or-create stream, then create/update the grade configuration's
 * streamIds union. Nothing is auto-assigned — the caller names the stream.
 */
export const associateStreamToClass = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await requireAdmin(request, "content.write");
    const input = parseInput(associateStreamSchema, request.data);
    const store = db();
    return store.runTransaction(async (tx) => {
      const boardSnap = await tx.get(store.doc(`boards/${input.boardId}`));
      if (!boardSnap.exists) throw invalidArgument(`Unknown board: ${input.boardId}`);
      if ((boardSnap.data() as { status?: string }).status === "archived") {
        throw failedPrecondition("Board is archived.");
      }
      // Reads first, writes buffered (Firestore transaction read-before-write rule).
      let streamId: string;
      let streamCreated = false;
      let pendingStream: { slugId: string; data: Record<string, unknown> } | null = null;
      if (input.streamId) {
        const snap = await tx.get(store.doc(`streams/${input.streamId}`));
        if (!snap.exists) throw invalidArgument(`Unknown stream: ${input.streamId}`);
        if ((snap.data() as { status?: string }).status === "archived") {
          throw failedPrecondition("Stream is archived.");
        }
        streamId = input.streamId;
      } else {
        const slugId = slugifyServer(input.streamNameEn ?? "");
        if (!slugId) throw invalidArgument("Stream name cannot produce a valid code.");
        const wanted = normalizedName(input.streamNameEn);
        const slugSnap = await tx.get(store.doc(`streams/${slugId}`));
        if (slugSnap.exists) {
          const existing = slugSnap.data() as Record<string, unknown>;
          if ((existing as { status?: string }).status === "archived") {
            throw failedPrecondition("A stream with this code exists but is archived.");
          }
          if (normalizedName(existing.nameEn) !== wanted) {
            throw failedPrecondition(
              `Stream code "${slugId}" already belongs to a different stream. Associate the existing stream instead.`,
            );
          }
          streamId = slugId;
        } else {
          const byName = await tx.get(
            store.collection("streams").where("nameEn", "==", input.streamNameEn!.trim()).limit(5),
          );
          const equivalent = byName.docs.find(
            (d) => normalizedName((d.data() as Record<string, unknown>).nameEn) === wanted,
          );
          if (equivalent) {
            streamId = equivalent.id;
          } else {
            const all = await tx.get(store.collection("streams").limit(500));
            const nextOrder =
              all.docs.reduce((max, d) => Math.max(max, Number(d.data().sortOrder ?? 0) || 0), 0) + 1;
            streamId = slugId;
            streamCreated = true;
            pendingStream = {
              slugId,
              data: {
                code: slugId,
                nameEn: input.streamNameEn!.trim(),
                nameHi: (input.streamNameHi ?? input.streamNameEn)!.trim(),
                descriptionEn: null,
                descriptionHi: null,
                sortOrder: nextOrder,
                status: "active",
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              },
            };
          }
        }
      }
      const existingConfigs=await tx.get(store.collection("gradeConfigs").where("boardId","==",input.boardId).where("grade","==",input.grade).limit(2));
      if(existingConfigs.size>1)throw failedPrecondition("Duplicate class configurations need review.");
      const configId = existingConfigs.docs[0]?.id??gradeConfigId(input.boardId, input.grade);
      const configRef = store.doc(`gradeConfigs/${configId}`);
      const configSnap = await tx.get(configRef);
      let configCreated = false;
      let finalStreamIds: string[];
      let configWrite: "create" | "update" | "none" = "none";
      if (configSnap.exists) {
        const d = configSnap.data() as Record<string, unknown>;
        if (d.status === "archived") throw failedPrecondition("Class configuration is archived.");
        const current = Array.isArray(d.streamIds) ? (d.streamIds as string[]) : [];
        finalStreamIds = current.includes(streamId) ? current : [...current, streamId];
        if (finalStreamIds.length !== current.length) configWrite = "update";
      } else {
        configCreated = true;
        finalStreamIds = [streamId];
        configWrite = "create";
      }
      // --- write phase ---
      if (pendingStream) {
        tx.set(store.doc(`streams/${pendingStream.slugId}`), pendingStream.data);
        await audit(tx, caller.uid, "curriculum_stream_created", pendingStream.slugId, "associateStreamToClass");
      }
      if (configWrite === "create") {
        tx.set(configRef, {
          boardId: input.boardId,
          grade: input.grade,
          displayOrder: input.grade,
          labelEn: `Class ${input.grade}`,
          labelHi: null,
          streamIds: finalStreamIds,
          status: "active",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        await audit(tx, caller.uid, "curriculum_grade_config_created", configId, "associateStreamToClass");
      } else if (configWrite === "update") {
        tx.update(configRef, { streamIds: finalStreamIds, updatedAt: FieldValue.serverTimestamp() });
        await audit(tx, caller.uid, "curriculum_grade_config_updated", configId, "associateStreamToClass");
      }
      return { streamId, gradeConfigId: configId, streamCreated, configCreated, streamIds: finalStreamIds };
    });
  },
);

const getRecordSchema = z
  .object({
    collection: z.enum(["boards", "streams", "subjects", "gradeConfigs", "curricula"]),
    id: z.string().trim().min(1).max(300),
  })
  .strict();

const PROJECTORS: Record<string, (id: string, d: Record<string, unknown>) => Record<string, unknown>> = {
  boards: projectBoard,
  streams: projectStream,
  subjects: projectSubject,
  gradeConfigs: projectGradeConfig,
  curricula: projectCurriculum,
};

export const getCurriculumRecord = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    await requireAdmin(request, "content.read");
    const input = parseInput(getRecordSchema, request.data);
    const snap = await db().doc(`${input.collection}/${input.id}`).get();
    if (!snap.exists) throw notFound("Record not found.");
    const project = PROJECTORS[input.collection]!;
    return { record: project(snap.id, snap.data() as Record<string, unknown>) };
  },
);
