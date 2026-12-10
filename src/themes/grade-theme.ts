import { LEARNING_THEME_IDS, type Grade, type LearningThemeId } from "@/types";
import { LEARNING_THEMES } from "./learning-themes";
import type { LearningThemeDefinition } from "./types";

/**
 * Explicit grade-to-theme mapping.
 *
 * Using `Record<Grade, LearningThemeId>` makes the mapping exhaustively checked
 * by TypeScript: a new grade cannot be added without assigning a theme.
 */
export const GRADE_THEME_MAP: Readonly<Record<Grade, LearningThemeId>> = {
  1: "little-explorers",
  2: "little-explorers",
  3: "little-explorers",
  4: "young-explorers",
  5: "young-explorers",
  6: "young-explorers",
  7: "knowledge-champions",
  8: "knowledge-champions",
  9: "knowledge-champions",
  10: "future-achievers",
  11: "future-achievers",
  12: "future-achievers",
};

export function isGrade(value: unknown): value is Grade {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 12;
}

/**
 * Accepts a numeric grade or a numeric string, as form input often arrives as
 * a string. Returns `null` for every invalid value instead of coercing it.
 */
export function parseGrade(value: unknown): Grade | null {
  if (isGrade(value)) {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim();

    if (!/^\d+$/.test(normalized)) {
      return null;
    }

    const numeric = Number(normalized);
    return isGrade(numeric) ? numeric : null;
  }

  return null;
}

export function getThemeIdForGrade(grade: unknown): LearningThemeId {
  const parsed = parseGrade(grade);

  if (parsed === null) {
    throw new RangeError(`Unsupported grade: ${String(grade)}. Expected an integer from 1 to 12.`);
  }

  return GRADE_THEME_MAP[parsed];
}

export function tryGetThemeIdForGrade(grade: unknown): LearningThemeId | null {
  const parsed = parseGrade(grade);

  return parsed === null ? null : GRADE_THEME_MAP[parsed];
}

export function getThemeForGrade(grade: unknown): LearningThemeDefinition {
  return LEARNING_THEMES[getThemeIdForGrade(grade)];
}

export function isLearningThemeId(value: unknown): value is LearningThemeId {
  return typeof value === "string" && (LEARNING_THEME_IDS as readonly string[]).includes(value);
}
