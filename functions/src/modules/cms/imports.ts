import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { z } from "zod";
import { parseInput } from "../../utils/validation";
import { permissionDenied } from "../../utils/errors";
import { db } from "../accounts/provisioning";
import { hasPermission } from "../admin/permissions";
import {
  alreadyExists,
  assertParentChainValid,
  auditInTx,
  failedPrecondition,
  loadCmsCaller,
  loadCurriculumRef,
  type CmsCaller,
} from "./shared";
import { createRevisionInternal } from "./content";
import { normalizeStatementForHash, validateQuestion } from "./validate";

/**
 * Bulk import (Phase 5H). The browser parses CSV/JSON (bounded, no formula
 * evaluation) and sends rows here. `dryRun: true` validates and previews
 * with zero writes; confirmation processes rows sequentially, records an
 * `importJobs` run with per-row results, and is idempotent per
 * (caller, importKey). Imported content always starts as draft and passes
 * the same ownership/scope/asset checks as interactive creation.
 * XLSX is intentionally unsupported (no safe parser dependency in repo).
 */

const importTypes = ["chapters", "topics", "videos", "notes", "questions"] as const;
type ImportType = (typeof importTypes)[number];

const importInput = z.object({
  type: z.enum(importTypes),
  importKey: z.string().trim().min(8).max(200),
  dryRun: z.boolean().optional(),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(200),
});

interface RowResult {
  readonly row: number;
  readonly status: "created" | "failed" | "skipped_duplicate";
  readonly id?: string;
  readonly error?: string;
}

const chapterRow = z.object({
  code: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,63}$/),
  curriculumId: z.string().trim().min(1),
  // Phase 5J.2: optional subject pin (validated against the curriculum).
  subjectId: z.string().trim().min(1).max(200).optional(),
  titleEn: z.string().trim().min(1).max(200),
  titleHi: z.string().trim().min(1).max(200),
  chapterNumber: z.number().int().min(1).max(200),
  descriptionEn: z.string().trim().max(1000).optional(),
  descriptionHi: z.string().trim().max(1000).optional(),
});

const topicRow = z.object({
  code: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,63}$/),
  chapterId: z.string().trim().min(1),
  titleEn: z.string().trim().min(1).max(200),
  titleHi: z.string().trim().min(1).max(200),
  order: z.number().int().min(1).max(10000),
});

function jobIdFor(uid: string, importKey: string): string {
  return createHash("sha256").update(`${uid}:${importKey}`).digest("hex").slice(0, 40);
}

function assertRowSubjectInCurriculum(
  curriculum: Awaited<ReturnType<typeof loadCurriculumRef>>,
  subjectId: string | undefined,
): void {
  if (!subjectId) return;
  if (curriculum.subjectId === subjectId || curriculum.subjectIds.includes(subjectId)) return;
  throw new HttpsError(
    "invalid-argument",
    `Subject ${subjectId} does not belong to curriculum ${curriculum.id}.`,
  );
}

async function createChapterRow(caller: CmsCaller, raw: unknown): Promise<string> {
  const row = chapterRow.parse(raw);
  const store = db();
  const curriculum = await loadCurriculumRef(store, row.curriculumId);
  assertRowSubjectInCurriculum(curriculum, row.subjectId);
  const id = `${row.curriculumId}--${row.code}`;
  const ref = store.doc(`chapters/${id}`);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) throw alreadyExists(`Chapter code ${row.code}`);
    tx.set(ref, {
      code: row.code,
      curriculumId: curriculum.id,
      boardId: curriculum.boardId,
      grade: curriculum.grade,
      subjectId: row.subjectId ?? curriculum.subjectId,
      title: { en: row.titleEn, hi: row.titleHi },
      titleEn: row.titleEn,
      titleHi: row.titleHi,
      descriptionEn: row.descriptionEn ?? null,
      descriptionHi: row.descriptionHi ?? null,
      chapterNumber: row.chapterNumber,
      order: row.chapterNumber,
      objectivesEn: [],
      objectivesHi: [],
      prerequisites: [],
      estimatedMinutes: null,
      status: "draft",
      visibility: "private",
      createdByUid: caller.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, "chapter_created", caller.uid, `chapter:${id}`);
  });
  return id;
}

async function createTopicRow(caller: CmsCaller, raw: unknown): Promise<string> {
  const row = topicRow.parse(raw);
  const store = db();
  const chapterSnap = await store.doc(`chapters/${row.chapterId}`).get();
  if (!chapterSnap.exists) throw new HttpsError("not-found", "Chapter was not found.");
  const chapter = chapterSnap.data() as Record<string, unknown>;
  const id = `${row.chapterId}--${row.code}`;
  const ref = store.doc(`topics/${id}`);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists) throw alreadyExists(`Topic code ${row.code}`);
    tx.set(ref, {
      code: row.code,
      chapterId: row.chapterId,
      curriculumId: String(chapter.curriculumId ?? ""),
      boardId: chapter.boardId ?? null,
      grade: chapter.grade ?? null,
      subjectId: chapter.subjectId ?? null,
      title: { en: row.titleEn, hi: row.titleHi },
      titleEn: row.titleEn,
      titleHi: row.titleHi,
      descriptionEn: null,
      descriptionHi: null,
      objectivesEn: [],
      objectivesHi: [],
      order: row.order,
      estimatedMinutes: null,
      difficulty: null,
      status: "draft",
      visibility: "private",
      createdByUid: caller.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await auditInTx(tx, caller.uid, "topic_created", caller.uid, `topic:${id}`);
  });
  return id;
}

async function validateContentRowDryRun(
  caller: CmsCaller,
  type: ImportType,
  raw: Record<string, unknown>,
): Promise<void> {
  void caller;
  const curriculumId = String(raw.curriculumId ?? "");
  if (!curriculumId) throw failedPrecondition("Row is missing curriculumId.");
  const store = db();
  const curriculum = await loadCurriculumRef(store, curriculumId);
  await assertParentChainValid(
    store,
    curriculum,
    typeof raw.chapterId === "string" ? raw.chapterId : null,
    typeof raw.topicId === "string" ? raw.topicId : null,
  );
  if (type === "questions") {
    const errors = validateQuestion({
      type: raw.questionType as never,
      statementEn: String(raw.statementEn ?? ""),
      options: (raw.options as never[]) ?? [],
      correctOptionIds: (raw.correctOptionIds as string[]) ?? [],
      correctBoolean: raw.correctBoolean as boolean | undefined,
      acceptedNumeric: raw.acceptedNumeric as number | undefined,
      tolerance: raw.tolerance as number | undefined,
      acceptedAnswers: (raw.acceptedAnswers as string[]) ?? [],
      modelAnswer: raw.modelAnswer as string | undefined,
      suggestedMarks: typeof raw.suggestedMarks === "number" ? raw.suggestedMarks : 1,
    });
    if (errors.length > 0) throw new HttpsError("invalid-argument", errors.join(" "));
    const hash = createHash("sha256")
      .update(normalizeStatementForHash(String(raw.statementEn ?? "")))
      .digest("hex");
    const dupes = await store
      .collection("contentRevisions")
      .where("curriculumId", "==", curriculumId)
      .where("statementHash", "==", hash)
      .where("status", "!=", "archived")
      .limit(1)
      .get();
    if (!dupes.empty) throw alreadyExists("Duplicate question statement");
  }
  if (type === "videos" && raw.videoSourceType === "external") {
    const { parseYouTubeVideoId } = await import("./validate");
    if (!raw.externalUrl || !parseYouTubeVideoId(String(raw.externalUrl))) {
      throw failedPrecondition("External videos need a valid YouTube URL.");
    }
  }
}

export const importContentRows = onCall(
  { enforceAppCheck: false, cors: true },
  async (request) => {
    const caller = await loadCmsCaller(request);
    const input = parseInput(importInput, request.data ?? {});
    const structureImport = input.type === "chapters" || input.type === "topics";
    if (structureImport && !hasPermission(caller.role, "content.write")) {
      throw permissionDenied("Structure imports require content.write permission.");
    }
    const store = db();
    const jobId = jobIdFor(caller.uid, input.importKey);
    const jobRef = store.doc(`importJobs/${jobId}`);
    const existingJob = await jobRef.get();
    if (existingJob.exists) {
      const data = existingJob.data() as Record<string, unknown>;
      if (data.status === "completed" && !input.dryRun) {
        return {
          jobId,
          status: "completed" as const,
          idempotentReplay: true,
          results: (data.results as RowResult[]) ?? [],
        };
      }
    }

    const results: RowResult[] = [];
    for (let index = 0; index < input.rows.length; index += 1) {
      const raw = input.rows[index]!;
      try {
        if (input.dryRun) {
          if (structureImport) {
            // Phase 5J.2: structure dry-runs now validate parent scope and
            // duplicate codes against the database (still zero writes), so
            // the Explorer preview matches what confirmation will do.
            if (input.type === "chapters") {
              const row = chapterRow.parse(raw);
              const curriculum = await loadCurriculumRef(store, row.curriculumId);
              assertRowSubjectInCurriculum(curriculum, row.subjectId);
              const existing = await store.doc(`chapters/${row.curriculumId}--${row.code}`).get();
              if (existing.exists) throw alreadyExists(`Chapter code ${row.code}`);
            } else {
              const row = topicRow.parse(raw);
              const chapterSnap = await store.doc(`chapters/${row.chapterId}`).get();
              if (!chapterSnap.exists) throw new HttpsError("not-found", "Chapter was not found.");
              if ((chapterSnap.data() as Record<string, unknown>).status === "archived") {
                throw failedPrecondition("Cannot add topics to an archived chapter.");
              }
              const existing = await store.doc(`topics/${row.chapterId}--${row.code}`).get();
              if (existing.exists) throw alreadyExists(`Topic code ${row.code}`);
            }
          } else {
            await validateContentRowDryRun(caller, input.type, raw);
          }
          results.push({ row: index + 1, status: "created", id: "dry-run" });
          continue;
        }
        let id: string;
        if (input.type === "chapters") {
          id = await createChapterRow(caller, raw);
        } else if (input.type === "topics") {
          id = await createTopicRow(caller, raw);
        } else {
          const typeMap: Record<string, string> = {
            videos: "video",
            notes: "note",
            questions: "question",
          };
          const created = await createRevisionInternal(caller, {
            ...raw,
            type: typeMap[input.type],
          });
          id = created.revisionId;
        }
        results.push({ row: index + 1, status: "created", id });
      } catch (error) {
        const code = error instanceof HttpsError ? error.code : "internal";
        const message = error instanceof Error ? error.message : "Row failed.";
        results.push({
          row: index + 1,
          status: code === "already-exists" ? "skipped_duplicate" : "failed",
          error: message,
        });
      }
    }

    if (!input.dryRun) {
      await store.runTransaction(async (tx) => {
        tx.set(jobRef, {
          createdByUid: caller.uid,
          type: input.type,
          importKey: input.importKey,
          status: "completed",
          totalRows: input.rows.length,
          createdCount: results.filter((r) => r.status === "created").length,
          failedCount: results.filter((r) => r.status === "failed").length,
          duplicateCount: results.filter((r) => r.status === "skipped_duplicate").length,
          results,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        await auditInTx(tx, caller.uid, "content_import_completed", caller.uid, `import:${jobId}`);
      });
    }
    return {
      jobId,
      status: input.dryRun ? ("dry_run" as const) : ("completed" as const),
      idempotentReplay: false,
      results,
    };
  },
);
