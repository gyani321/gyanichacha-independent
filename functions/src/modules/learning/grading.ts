/**
 * Pure objective grading for assessment questions (Phase 7). No Firebase
 * imports — unit-tested directly. Subjective types (short/long answer)
 * return `pending_manual` and never an invented score.
 */

export type AssessmentAnswer = string | number | boolean | readonly string[] | null | undefined;

export interface QuestionKeyData {
  readonly correctOptionIds?: readonly string[] | null;
  readonly correctBoolean?: boolean | null;
  readonly acceptedNumeric?: number | null;
  readonly tolerance?: number | null;
  readonly acceptedAnswers?: readonly string[] | null;
  readonly modelAnswer?: string | null;
}

export type ObjectiveGrade =
  | { readonly kind: "correct" | "incorrect" | "unanswered" }
  | { readonly kind: "pending_manual" };

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function gradeObjectiveAnswer(
  questionType: string,
  key: QuestionKeyData,
  answer: AssessmentAnswer,
): ObjectiveGrade {
  const isEmpty =
    answer === null ||
    answer === undefined ||
    (typeof answer === "string" && answer.trim() === "") ||
    (Array.isArray(answer) && answer.length === 0);
  if (isEmpty) return { kind: "unanswered" };

  switch (questionType) {
    case "single_mcq": {
      const correct = (key.correctOptionIds ?? [])[0] ?? null;
      return { kind: typeof answer === "string" && answer === correct ? "correct" : "incorrect" };
    }
    case "multiple_mcq": {
      if (!Array.isArray(answer)) return { kind: "incorrect" };
      const expected = new Set(key.correctOptionIds ?? []);
      const given = new Set(answer as readonly string[]);
      const exact =
        expected.size === given.size && [...expected].every((id) => given.has(id));
      return { kind: exact ? "correct" : "incorrect" };
    }
    case "true_false": {
      return { kind: typeof answer === "boolean" && answer === key.correctBoolean ? "correct" : "incorrect" };
    }
    case "numerical": {
      if (typeof answer !== "number" || !Number.isFinite(answer)) return { kind: "incorrect" };
      if (typeof key.acceptedNumeric !== "number") return { kind: "incorrect" };
      const tolerance = typeof key.tolerance === "number" && key.tolerance >= 0 ? key.tolerance : 0;
      return { kind: Math.abs(answer - key.acceptedNumeric) <= tolerance ? "correct" : "incorrect" };
    }
    case "fill_blank": {
      if (typeof answer !== "string") return { kind: "incorrect" };
      const normalized = normalizeText(answer);
      const accepted = (key.acceptedAnswers ?? []).map(normalizeText);
      return { kind: accepted.includes(normalized) ? "correct" : "incorrect" };
    }
    case "short_answer":
    case "long_answer":
      return { kind: "pending_manual" };
    default:
      return { kind: "incorrect" };
  }
}

export function isSubjectiveType(questionType: string): boolean {
  return questionType === "short_answer" || questionType === "long_answer";
}
