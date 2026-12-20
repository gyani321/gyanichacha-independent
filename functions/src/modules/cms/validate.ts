/**
 * Pure CMS payload validation helpers (Phase 5D/5F). No Firebase imports —
 * unit-tested directly. Server callables reuse these so client, import and
 * direct API paths enforce identical rules.
 */

/** Verified files still have to match their educational use. */
export function matchesMaterialAsset(type: unknown, resourceKind: unknown, kind: unknown) {
  if (type === "video") return kind === "video";
  if (type === "lesson") return kind === "image";
  if (type !== "note" && type !== "resource") return false;
  if (resourceKind === "pdf" || resourceKind === "image") return kind === resourceKind;
  return kind === "pdf" || kind === "image";
}

export const QUESTION_TYPES = [
  "single_mcq",
  "multiple_mcq",
  "true_false",
  "numerical",
  "fill_blank",
  "short_answer",
  "long_answer",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface QuestionOption {
  readonly id: string;
  readonly labelEn: string;
  readonly labelHi?: string | null;
}

export interface QuestionValidationInput {
  readonly type: QuestionType;
  readonly statementEn: string;
  readonly options?: readonly QuestionOption[];
  readonly correctOptionIds?: readonly string[];
  readonly correctBoolean?: boolean;
  readonly acceptedNumeric?: number;
  readonly tolerance?: number;
  readonly acceptedAnswers?: readonly string[];
  readonly modelAnswer?: string;
  readonly suggestedMarks: number;
}

export function validateQuestion(input: QuestionValidationInput): string[] {
  const errors: string[] = [];
  if (!input.statementEn || input.statementEn.trim().length < 3) {
    errors.push("Question statement is required.");
  }
  if (!Number.isFinite(input.suggestedMarks) || input.suggestedMarks < 0) {
    errors.push("Suggested marks must be a non-negative number.");
  }
  const options = input.options ?? [];
  const optionIds = new Set(options.map((o) => o.id));
  if (options.length !== optionIds.size) {
    errors.push("Duplicate option identifiers.");
  }
  const labels = options.map((o) => o.labelEn.trim().toLowerCase()).filter(Boolean);
  if (options.some((o) => !o.labelEn.trim())) {
    errors.push("Every option needs English text.");
  }
  if (labels.length !== new Set(labels).size) {
    errors.push("Duplicate or empty options are not allowed.");
  }

  switch (input.type) {
    case "single_mcq": {
      if (options.length < 2) errors.push("Single-answer MCQ needs at least two options.");
      const correct = input.correctOptionIds ?? [];
      if (correct.length !== 1 || !optionIds.has(correct[0] ?? "")) {
        errors.push("Single-answer MCQ needs exactly one valid correct option.");
      }
      break;
    }
    case "multiple_mcq": {
      if (options.length < 2) errors.push("Multiple-answer MCQ needs at least two options.");
      const correct = input.correctOptionIds ?? [];
      if (correct.length < 1) errors.push("Multiple-answer MCQ needs at least one correct option.");
      if (new Set(correct).size !== correct.length) errors.push("Duplicate correct options.");
      if (correct.some((id) => !optionIds.has(id))) {
        errors.push("Correct options must reference existing options.");
      }
      break;
    }
    case "true_false": {
      if (typeof input.correctBoolean !== "boolean") {
        errors.push("True/false questions need a correct answer.");
      }
      break;
    }
    case "numerical": {
      if (typeof input.acceptedNumeric !== "number" || !Number.isFinite(input.acceptedNumeric)) {
        errors.push("Numerical questions need a finite accepted answer.");
      }
      if (
        input.tolerance !== undefined &&
        (!Number.isFinite(input.tolerance) || input.tolerance < 0)
      ) {
        errors.push("Tolerance must be a non-negative finite number.");
      }
      break;
    }
    case "fill_blank": {
      const answers = (input.acceptedAnswers ?? []).map((a) => a.trim()).filter(Boolean);
      if (answers.length < 1) errors.push("Fill-in-the-blank needs an accepted answer.");
      break;
    }
    case "short_answer":
    case "long_answer": {
      if (!input.modelAnswer || input.modelAnswer.trim().length < 10) {
        errors.push("Model answer is required (at least 10 characters).");
      }
      break;
    }
  }
  return errors;
}

export function normalizeStatementForHash(statement: string): string {
  return statement.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Parse a YouTube URL to its video id. Accepts watch/shorts/live/youtu.be
 * forms on youtube.com/youtu.be hosts only; rejects everything else
 * (no embed codes, no arbitrary hosts, no fetching).
 */
export function parseYouTubeVideoId(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return idPattern.test(id) ? id : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") {
      const id = url.searchParams.get("v") ?? "";
      return idPattern.test(id) ? id : null;
    }
    const segments = url.pathname.split("/").filter(Boolean);
    if (
      segments.length === 2 &&
      ["shorts", "live", "embed", "v"].includes(segments[0] ?? "") &&
      idPattern.test(segments[1] ?? "")
    ) {
      return segments[1]!;
    }
  }
  return null;
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
