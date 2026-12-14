import { callBackend } from "@/lib/firebase/callable-transport";

/**
 * Client wrappers for curriculum structure callables (Phase 5B).
 * All reads/writes are server-authorized; the client never writes
 * curriculum collections directly.
 */

export interface BoardRecord {
  readonly id: string;
  readonly code: string;
  readonly nameEn: string | null;
  readonly nameHi: string | null;
  readonly shortName: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly category: string | null;
  readonly region: string | null;
  readonly isEnabled: boolean;
  readonly status: string | null;
  readonly visibility: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface StreamRecord {
  readonly id: string;
  readonly code: string;
  readonly nameEn: string | null;
  readonly nameHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly sortOrder: number | null;
  readonly status: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface SubjectRecord {
  readonly id: string;
  readonly code: string;
  readonly nameEn: string | null;
  readonly nameHi: string | null;
  readonly descriptionEn: string | null;
  readonly descriptionHi: string | null;
  readonly boardId: string | null;
  readonly sortOrder: number | null;
  readonly status: string | null;
  readonly visibility: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface GradeConfigRecord {
  readonly id: string;
  readonly boardId: string | null;
  readonly grade: number | null;
  readonly displayOrder: number | null;
  readonly labelEn: string | null;
  readonly labelHi: string | null;
  readonly streamIds: readonly string[];
  readonly status: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface CurriculumRecord {
  readonly id: string;
  readonly boardId: string | null;
  readonly grade: number | null;
  readonly streamId: string | null;
  readonly academicYear: string | null;
  readonly version: string | null;
  readonly titleEn: string | null;
  readonly titleHi: string | null;
  readonly subjectIds: readonly string[];
  readonly status: string | null;
  readonly visibility: string | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

async function call<TArgs, TResult>(name: string, args: TArgs): Promise<TResult> {
  return callBackend<TArgs, TResult>(name, args);
}

export interface AddSubjectResult {
  readonly subjectId: string;
  readonly curriculumId: string;
  readonly subjectCreated: boolean;
  readonly curriculumCreated: boolean;
  readonly subjectIds: readonly string[];
}

/**
 * Phase 5J.3 composite operation: find-or-create the catalogue subject and
 * its curriculum mapping for a class/stream scope in one transaction.
 */
export async function addSubjectToCurriculum(input: {
  boardId: string;
  grade: number;
  streamId?: string | null;
  subjectNameEn?: string;
  subjectNameHi?: string;
  existingSubjectId?: string;
  academicYear?: string;
  version?: string;
}): Promise<AddSubjectResult> {
  return call("addSubjectToCurriculum", input);
}

export interface AssociateStreamResult {
  readonly streamId: string;
  readonly gradeConfigId: string;
  readonly streamCreated: boolean;
  readonly configCreated: boolean;
  readonly streamIds: readonly string[];
}

/** Phase 5J.3: explicitly associate (or create) a stream for a class, atomically. */
export async function associateStreamToClass(input: {
  boardId: string;
  grade: number;
  streamId?: string;
  streamNameEn?: string;
  streamNameHi?: string;
}): Promise<AssociateStreamResult> {
  return call("associateStreamToClass", input);
}

export interface ListInput {
  readonly status?: string;
  readonly search?: string;
  readonly limit?: number;
  readonly cursor?: string;
}

export async function listBoards(input: ListInput = {}): Promise<{
  boards: readonly BoardRecord[];
  nextCursor?: string | null;
}> {
  return call("listBoards", input);
}

export async function createBoard(input: {
  code: string;
  nameEn: string;
  nameHi: string;
  shortName: string;
  descriptionEn?: string;
  descriptionHi?: string;
  category: "central" | "state" | "other";
  region?: string | null;
  isEnabled?: boolean;
}): Promise<{ id: string; created: boolean }> {
  return call("createBoard", input);
}

export async function updateBoard(input: {
  id: string;
  nameEn?: string;
  nameHi?: string;
  shortName?: string;
  descriptionEn?: string | null;
  descriptionHi?: string | null;
  category?: "central" | "state" | "other";
  region?: string | null;
  isEnabled?: boolean;
  status?: "draft" | "published";
  visibility?: "private" | "public";
}): Promise<{ id: string; updated: boolean }> {
  return call("updateBoard", input);
}

export async function archiveBoard(id: string): Promise<{ id: string; archived: boolean }> {
  return call("archiveBoard", { id });
}

export async function restoreBoard(id: string): Promise<{ id: string; restored: boolean }> {
  return call("restoreBoard", { id });
}

export async function listStreams(input: ListInput = {}): Promise<{
  streams: readonly StreamRecord[];
  nextCursor?: string | null;
}> {
  return call("listStreams", input);
}

export async function createStream(input: {
  code: string;
  nameEn: string;
  nameHi: string;
  descriptionEn?: string;
  descriptionHi?: string;
  sortOrder?: number;
}): Promise<{ id: string; created: boolean }> {
  return call("createStream", input);
}

export async function updateStream(input: {
  id: string;
  nameEn?: string;
  nameHi?: string;
  sortOrder?: number;
}): Promise<{ id: string; updated: boolean }> {
  return call("updateStream", input);
}

export async function archiveStream(id: string): Promise<{ id: string; archived: boolean }> {
  return call("archiveStream", { id });
}

export async function restoreStream(id: string): Promise<{ id: string; restored: boolean }> {
  return call("restoreStream", { id });
}

export async function listSubjects(input: ListInput = {}): Promise<{
  subjects: readonly SubjectRecord[];
  nextCursor?: string | null;
}> {
  return call("listSubjects", input);
}

export async function createSubject(input: {
  code: string;
  nameEn: string;
  nameHi: string;
  descriptionEn?: string;
  descriptionHi?: string;
  sortOrder?: number;
}): Promise<{ id: string; created: boolean }> {
  return call("createSubject", input);
}

export async function updateSubject(input: {
  id: string;
  nameEn?: string;
  nameHi?: string;
  sortOrder?: number;
}): Promise<{ id: string; updated: boolean }> {
  return call("updateSubject", input);
}

export async function archiveSubject(id: string): Promise<{ id: string; archived: boolean }> {
  return call("archiveSubject", { id });
}

export async function restoreSubject(id: string): Promise<{ id: string; restored: boolean }> {
  return call("restoreSubject", { id });
}

export async function listGradeConfigs(
  input: {
    boardId?: string;
    status?: string;
    limit?: number;
    cursor?: string;
  } = {},
): Promise<{ gradeConfigs: readonly GradeConfigRecord[]; nextCursor?: string | null }> {
  return call("listGradeConfigs", input);
}

export async function createGradeConfig(input: {
  boardId: string;
  grade: number;
  displayOrder?: number;
  labelEn?: string;
  labelHi?: string;
  streamIds?: readonly string[];
}): Promise<{ id: string; created: boolean }> {
  return call("createGradeConfig", input);
}

export async function updateGradeConfig(input: {
  boardId: string;
  grade: number;
  displayOrder?: number;
  labelEn?: string | null;
  labelHi?: string | null;
  streamIds?: readonly string[];
}): Promise<{ id: string; updated: boolean }> {
  return call("updateGradeConfig", input);
}

export async function archiveGradeConfig(id: string): Promise<{ id: string; archived: boolean }> {
  return call("archiveGradeConfig", { id });
}

export async function restoreGradeConfig(id: string): Promise<{ id: string; restored: boolean }> {
  return call("restoreGradeConfig", { id });
}

export async function listCurricula(
  input: {
    boardId?: string;
    grade?: number;
    subjectId?: string;
    status?: string;
    limit?: number;
    cursor?: string;
  } = {},
): Promise<{ curricula: readonly CurriculumRecord[]; nextCursor?: string | null }> {
  return call("listCurricula", input);
}

export async function createCurriculum(input: {
  boardId: string;
  grade: number;
  streamId?: string | null;
  academicYear: string;
  version: string;
  titleEn: string;
  titleHi: string;
  descriptionEn?: string;
  descriptionHi?: string;
  subjectIds: readonly string[];
}): Promise<{ id: string; created: boolean }> {
  return call("createCurriculum", input);
}

export async function updateCurriculum(input: {
  id: string;
  titleEn?: string;
  titleHi?: string;
  subjectIds?: readonly string[];
  status?: "draft" | "in_review" | "published" | "approved";
  visibility?: "private" | "public";
}): Promise<{ id: string; updated: boolean }> {
  return call("updateCurriculum", input);
}

export async function archiveCurriculum(id: string): Promise<{ id: string; archived: boolean }> {
  return call("archiveCurriculum", { id });
}

export async function restoreCurriculum(id: string): Promise<{ id: string; restored: boolean }> {
  return call("restoreCurriculum", { id });
}
