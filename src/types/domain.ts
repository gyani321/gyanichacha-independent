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
export const BOARD_IDS = ["cbse", "icse", "maharashtra-state-board", "mp-state-board"] as const;

export type BoardId = (typeof BOARD_IDS)[number];

/** Languages currently represented in configuration. */
export const LANGUAGE_CODES = ["en", "hi", "mr", "gu"] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

/**
 * Platform roles. Administrative roles (Phase 5A) are granted only by trusted
 * server operations (bootstrap/callables) — never by client registration.
 */
export const USER_ROLES = [
  "student",
  "parent",
  "teacher",
  "reviewer",
  "admin",
  "super-admin",
  "editor",
  "contributor",
] as const;

export type UserRole = (typeof USER_ROLES)[number];
