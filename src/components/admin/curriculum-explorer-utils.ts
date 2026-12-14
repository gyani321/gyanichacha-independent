/**
 * Pure helpers for the Curriculum Explorer (Phase 5J.2). Kept framework-free
 * so bulk parsing, slugging and reorder planning are unit-testable without
 * rendering the explorer.
 */

/**
 * Node keys along a selection's path (including itself when it is a branch),
 * used to expand ancestors for deep links and breadcrumb jumps. Subject and
 * chapter keys do not encode their parents, so only derivable prefixes are
 * returned for them.
 */
export function pathKeysFor(key: string): string[] {
  const [kind, a, b] = key.split(":");
  if (kind === "board") return [key];
  if (kind === "class") return [`board:${a}`, key];
  if (kind === "stream") return [`board:${a}`, `class:${a}:${b}`, key];
  if (kind === "chapter") return [key];
  if (kind === "topic") return [`chapter:${a}`, key];
  return [key]; // subject:<curriculumId>:<subjectId>
}

/**
 * Drain a cursor-paginated list endpoint (bounded). Phase 5J.3: replaces
 * single-page 50-record reads that could silently hide records beyond the
 * first page. Stops on a null/empty cursor, a repeated cursor, or the page cap.
 */
export async function collectPages<T>(
  fetchPage: (cursor?: string) => Promise<{ items: readonly T[]; nextCursor?: string | null }>,
  maxPages = 20,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | undefined;
  const seen = new Set<string>();
  for (let page = 0; page < maxPages; page += 1) {
    const result = await fetchPage(cursor);
    all.push(...result.items);
    const next = result.nextCursor ?? undefined;
    if (!next || seen.has(next)) break;
    seen.add(next);
    cursor = next;
  }
  return all;
}

export function slugifyTitle(text: string): string {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug.length >= 2 ? slug : "item";
}

export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-x`;
}

export interface BulkLine {
  readonly line: number;
  readonly titleEn: string;
  readonly titleHi: string;
  readonly error: string | null;
}

/**
 * Parse pasted bulk titles: one per line, optional "EN | HI" separator.
 * When no Hindi title is supplied it falls back to English (the backend
 * requires both locales; the record stays a private draft either way).
 */
export function parseBulkLines(text: string, existingTitles: readonly string[]): BulkLine[] {
  const existing = new Set(existingTitles.map((t) => t.trim().toLowerCase()).filter(Boolean));
  const seen = new Set<string>();
  return text.split(/\r?\n/).map((raw, index) => {
    const [enPart = "", hiPart = ""] = raw.split("|");
    const titleEn = enPart.trim();
    const titleHi = hiPart.trim() || titleEn;
    let error: string | null = null;
    if (!titleEn) error = "empty";
    else if (seen.has(titleEn.toLowerCase())) error = "duplicate-in-batch";
    else if (existing.has(titleEn.toLowerCase())) error = "duplicate-existing";
    if (titleEn) seen.add(titleEn.toLowerCase());
    return { line: index + 1, titleEn, titleHi, error };
  });
}

/** Minimal RFC-style CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      pushField();
    } else if (ch === "\n") {
      pushRow();
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) pushRow();
  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export interface CurriculumCsvRow {
  readonly row: number;
  readonly chapterNumber: number | null;
  readonly chapterTitleEn: string;
  readonly chapterTitleHi: string;
  readonly topicNumber: number | null;
  readonly topicTitleEn: string;
  readonly topicTitleHi: string;
  readonly descriptionEn: string;
  readonly error: string | null;
}

const HEADER_ALIASES: Record<string, keyof Omit<CurriculumCsvRow, "row" | "error">> = {
  chapterno: "chapterNumber",
  chapternumber: "chapterNumber",
  chaptertitle: "chapterTitleEn",
  chaptertitleen: "chapterTitleEn",
  titleen: "chapterTitleEn",
  chaptertitlehi: "chapterTitleHi",
  titlehi: "chapterTitleHi",
  topicno: "topicNumber",
  topicnumber: "topicNumber",
  order: "topicNumber",
  topictitle: "topicTitleEn",
  topictitleen: "topicTitleEn",
  topictitlehi: "topicTitleHi",
  description: "descriptionEn",
  descriptionen: "descriptionEn",
};

/**
 * Map a structured curriculum CSV onto typed rows. Accepted headers
 * (case/space/punctuation-insensitive): chapter number/title (EN/HI),
 * topic number/title (EN/HI), description. Missing numbers are inferred
 * from row order by the caller.
 */
export function parseCurriculumCsv(text: string): {
  rows: CurriculumCsvRow[];
  error: string | null;
} {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], error: "no-rows" };
  const header = table[0]!.map(normalizeHeader);
  const columnFor = new Map<string, number>();
  header.forEach((name, index) => {
    const field = HEADER_ALIASES[name];
    if (field && !columnFor.has(field)) columnFor.set(field, index);
  });
  if (!columnFor.has("chapterTitleEn")) return { rows: [], error: "missing-chapter-title-column" };
  const cell = (cells: string[], field: string): string => {
    const index = columnFor.get(field);
    return index === undefined ? "" : (cells[index] ?? "").trim();
  };
  let chapterCounter = 0;
  let topicCounter = 0;
  let lastChapterKey = "";
  const rows = table.slice(1).map((cells, index) => {
    const chapterTitleEn = cell(cells, "chapterTitleEn");
    const chapterKey = `${cell(cells, "chapterNumber")}|${chapterTitleEn.toLowerCase()}`;
    if (chapterKey !== lastChapterKey) {
      chapterCounter += 1;
      topicCounter = 0;
      lastChapterKey = chapterKey;
    }
    topicCounter += 1;
    const rawChapterNo = cell(cells, "chapterNumber");
    const rawTopicNo = cell(cells, "topicNumber");
    const chapterNumber = rawChapterNo ? Number(rawChapterNo) : chapterCounter;
    const topicNumber = rawTopicNo ? Number(rawTopicNo) : topicCounter;
    let error: string | null = null;
    if (!chapterTitleEn) error = "missing-chapter-title";
    else if (!Number.isInteger(chapterNumber) || chapterNumber < 1 || chapterNumber > 200)
      error = "invalid-chapter-number";
    else if (!Number.isInteger(topicNumber) || topicNumber < 1 || topicNumber > 10000)
      error = "invalid-topic-number";
    return {
      row: index + 2,
      chapterNumber,
      chapterTitleEn,
      chapterTitleHi: cell(cells, "chapterTitleHi") || chapterTitleEn,
      topicNumber,
      topicTitleEn: cell(cells, "topicTitleEn"),
      topicTitleHi: cell(cells, "topicTitleHi") || cell(cells, "topicTitleEn"),
      descriptionEn: cell(cells, "descriptionEn"),
      error,
    } satisfies CurriculumCsvRow;
  });
  return { rows, error: null };
}

/** Effective subject ids for a curriculum (singular legacy field + list). */
export function effectiveSubjectIds(curriculum: {
  readonly subjectId?: string | null;
  readonly subjectIds: readonly string[];
}): string[] {
  const ids = [...curriculum.subjectIds];
  const singular =
    curriculum.subjectId && typeof curriculum.subjectId === "string"
      ? curriculum.subjectId
      : null;
  if (singular && !ids.includes(singular)) ids.unshift(singular);
  return ids;
}

export interface ChapterLike {
  readonly id: string;
  readonly subjectId?: string | null;
  readonly chapterNumber?: number | null;
  readonly order?: number | null;
  readonly titleEn?: string | null;
}

/**
 * Chapters belonging to one subject node. Legacy chapters with no subject
 * pin belong to the subject only when the curriculum effectively has a
 * single subject; otherwise they surface as "unassigned" (see
 * unassignedChapters) so they are never silently shown under every subject.
 */
export function chaptersForSubject<T extends ChapterLike>(
  chapters: readonly T[],
  curriculum: Parameters<typeof effectiveSubjectIds>[0],
  subjectId: string,
): T[] {
  const effective = effectiveSubjectIds(curriculum);
  return chapters.filter(
    (c) =>
      c.subjectId === subjectId ||
      (c.subjectId == null &&
        effective.length === 1 &&
        effective[0] === subjectId),
  );
}

export function unassignedChapters<T extends ChapterLike>(
  chapters: readonly T[],
  curriculum: Parameters<typeof effectiveSubjectIds>[0],
): T[] {
  if (effectiveSubjectIds(curriculum).length <= 1) return [];
  return chapters.filter((c) => c.subjectId == null);
}

export function sortChapters<T extends ChapterLike>(chapters: readonly T[]): T[] {
  return [...chapters].sort((a, b) => {
    const an = a.chapterNumber ?? a.order ?? 9999;
    const bn = b.chapterNumber ?? b.order ?? 9999;
    if (an !== bn) return an - bn;
    return (a.titleEn ?? a.id).localeCompare(b.titleEn ?? b.id);
  });
}

export interface OrderUpdate {
  readonly id: string;
  readonly value: number;
}

/**
 * Plan a move-up/move-down reorder as number swaps between neighbours.
 * The trusted update callables persist each number; a swap needs no new
 * backend surface and a retry after a partial failure is idempotent.
 */
export function planSwap(
  items: readonly { readonly id: string; readonly number: number }[],
  index: number,
  direction: "up" | "down",
): { readonly updates: readonly OrderUpdate[]; readonly swappedIndex: number } | null {
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return null;
  const mine = items[index]!;
  const theirs = items[target]!;
  if (mine.number === theirs.number) return null;
  return {
    updates: [
      { id: mine.id, value: theirs.number },
      { id: theirs.id, value: mine.number },
    ],
    swappedIndex: target,
  };
}
