import type { BoardId, LanguageCode } from "@/types";
import { BOARD_DEFINITIONS } from "./boards";
import { MVP_GRADES, MVP_SCOPE } from "./mvp";

/**
 * Academic onboarding configuration (Phase 4B.4).
 *
 * Canonical client-side lists for boards, grades, streams, languages and
 * predefined learning preferences. The Functions backend mirrors these
 * values in `functions/src/modules/accounts/academic-config.ts` (parity is
 * covered by unit tests) because Functions cannot import from `@/`.
 *
 * Competitive-examination programs (JEE/NEET/foundation/dropper) are future
 * scope: they may be shown as coming-soon only and are not selectable here.
 */

export type LearningProgramId = "school";

export const IMPLEMENTED_PROGRAMS: readonly LearningProgramId[] = ["school"];

export const COMING_SOON_PROGRAMS = [
  "jee-main",
  "jee-advanced",
  "neet-ug",
  "foundation",
  "dropper",
] as const;

export type SeniorSecondaryStreamId = "science" | "commerce" | "humanities" | "vocational";

export const SENIOR_SECONDARY_STREAMS: readonly SeniorSecondaryStreamId[] = [
  "science",
  "commerce",
  "humanities",
  "vocational",
];

export function isStreamRequiredGrade(grade: number): boolean {
  return grade >= 11 && grade <= 12;
}

export const ONBOARDING_BOARD_IDS: readonly BoardId[] = BOARD_DEFINITIONS.map((b) => b.id);

export const ONBOARDING_INTERFACE_LANGUAGES: readonly LanguageCode[] = ["en", "hi"];
export const ONBOARDING_CONTENT_LANGUAGES: readonly LanguageCode[] = ["en", "hi"];

export const LEARNING_PREFERENCE_IDS = [
  "practice-questions",
  "video-lessons",
  "reading-notes",
  "quizzes",
  "revision-plans",
] as const;

export type LearningPreferenceId = (typeof LEARNING_PREFERENCE_IDS)[number];

/**
 * Whether actual learning content exists for a board/grade today
 * (MVP: CBSE Classes 6–8). Other combinations are honest "interface
 * preview / content coming later" states, never advertised as complete.
 */
export function isCurriculumContentAvailable(boardId: BoardId, grade: number): boolean {
  return boardId === MVP_SCOPE.boardId && MVP_GRADES.includes(grade as (typeof MVP_GRADES)[number]);
}
