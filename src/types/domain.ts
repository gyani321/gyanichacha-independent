/**
 * Shared domain primitives.
 *
 * These unions are the compile-time source of truth for values that also have
 * runtime configuration in `src/config` and `src/themes`. Adding a grade,
 * board, language or theme starts here and must be reflected in configuration.
 */

export const GRADE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

/** Indian school classes supported by the platform architecture. */
export type Grade = (typeof GRADE_IDS)[number];

export const LEARNING_THEME_IDS = [
  "little-explorers",
  "young-explorers",
  "knowledge-champions",
  "future-achievers",
] as const;

/** Age-adaptive presentation system identifiers (not separate applications). */
export type LearningThemeId = (typeof LEARNING_THEME_IDS)[number];

/** Education boards the architecture is designed to support. */
export type BoardId = "cbse" | "icse" | "maharashtra-state-board" | "mp-state-board";

/** Languages currently represented in configuration. */
export type LanguageCode = "en" | "hi" | "mr" | "gu";

/** Platform roles used for authorization planning. */
export type UserRole = "student" | "parent" | "teacher" | "reviewer" | "admin";
