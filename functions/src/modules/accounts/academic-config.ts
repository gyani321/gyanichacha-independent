/**
 * Academic onboarding validation (pure, unit-testable).
 *
 * Mirrors `src/config/onboarding.ts` + board/language configuration on the
 * client (Functions cannot import from `@/`). Parity between the two lists
 * is asserted by root unit tests. Keep them in sync when adding boards,
 * streams, languages or preferences.
 */

export const ACADEMIC_BOARD_IDS = [
  "cbse",
  "icse",
  "maharashtra-state-board",
  "mp-state-board",
] as const;

export const SENIOR_SECONDARY_STREAMS = [
  "science",
  "commerce",
  "humanities",
  "vocational",
] as const;

export const INTERFACE_LANGUAGES = ["en", "hi"] as const;
export const CONTENT_LANGUAGES = ["en", "hi"] as const;

export const LEARNING_PREFERENCE_IDS = [
  "practice-questions",
  "video-lessons",
  "reading-notes",
  "quizzes",
  "revision-plans",
] as const;

export const ONBOARDING_SCHEMA_VERSION = 1;

/**
 * Phase 5J.5 Firestore catalogue shape (bounded projection served by
 * `getOnboardingCatalogue`). When gradeConfigs exist, board/grade/stream
 * associations are validated against this catalogue; when the catalogue is
 * completely empty (fresh dev fixture), the legacy config lists above remain
 * the fallback so pre-existing flows keep working.
 */
export interface OnboardingCatalogue {
  readonly boards: readonly { readonly id: string }[];
  readonly gradeConfigs: readonly {
    readonly boardId: string;
    readonly grade: number;
    readonly streamIds: readonly string[];
  }[];
  readonly streams: readonly { readonly id: string }[];
}

export function catalogueIsEmpty(catalogue: OnboardingCatalogue): boolean {
  return catalogue.boards.length === 0 && catalogue.gradeConfigs.length === 0;
}

/** Streams configured for a board+grade in the catalogue (null = not configured). */
export function catalogueStreamsFor(
  catalogue: OnboardingCatalogue,
  boardId: string,
  grade: number,
): readonly string[] | null {
  const found = catalogue.gradeConfigs.find((g) => g.boardId === boardId && g.grade === grade);
  return found ? found.streamIds : null;
}

/**
 * Validate a partial draft against the Firestore catalogue associations.
 * Only associations fully determined by provided fields are checked.
 */
export function validateDraftAgainstCatalogue(
  draft: AcademicDraft,
  catalogue: OnboardingCatalogue,
): string[] {
  if (catalogueIsEmpty(catalogue)) return [];
  const errors: string[] = [];
  const boardIds = new Set<string>([
    ...catalogue.boards.map((b) => b.id),
    ...catalogue.gradeConfigs.map((g) => g.boardId),
  ]);
  if (draft.boardId !== undefined && !boardIds.has(draft.boardId)) {
    errors.push("boardId is not available in the catalogue");
  }
  if (draft.boardId !== undefined && draft.grade !== undefined) {
    const configured = catalogueStreamsFor(catalogue, draft.boardId, draft.grade);
    if (configured === null) {
      // Only enforce grade association when this board has catalogue rows.
      if (catalogue.gradeConfigs.some((g) => g.boardId === draft.boardId)) {
        errors.push("grade is not available for the selected board");
      }
    } else if (
      draft.streamId !== undefined &&
      draft.streamId !== null &&
      !configured.includes(draft.streamId)
    ) {
      errors.push("streamId is not configured for the selected board and class");
    }
  }
  return errors;
}

/**
 * Validate a complete profile against the Firestore catalogue. Stream is
 * required exactly when the catalogue configures streams for board+grade
 * (never a separate hardcoded rule); without a catalogue this mirrors the
 * legacy Classes 11–12 rule via `validateCompleteProfile`.
 */
export function validateCompleteProfileCatalogue(
  draft: AcademicDraft,
  catalogue: OnboardingCatalogue,
): { valid: true; profile: ValidatedAcademicProfile } | { valid: false; errors: string[] } {
  if (catalogueIsEmpty(catalogue)) return validateCompleteProfile(draft);
  const errors = validateAcademicDraft(draft);
  // Legacy stream/grade cross-rules are superseded by catalogue configuration.
  const withoutLegacyStreamRule = errors.filter(
    (e) =>
      !/streamId (applies only|is required|is not a supported)/.test(e) &&
      !/boardId is not a supported board/.test(e),
  );
  // Catalogue membership replaces the legacy board allowlist check.
  const draftBoardKnown =
    draft.boardId === undefined ||
    catalogue.boards.some((b) => b.id === draft.boardId) ||
    catalogue.gradeConfigs.some((g) => g.boardId === draft.boardId);
  if (draft.boardId !== undefined && !draftBoardKnown) {
    withoutLegacyStreamRule.push("boardId is not available in the catalogue");
  }
  if (draft.boardId === undefined) withoutLegacyStreamRule.push("boardId is required");
  if (draft.grade === undefined) withoutLegacyStreamRule.push("grade is required");
  if (draft.interfaceLanguage === undefined)
    withoutLegacyStreamRule.push("interfaceLanguage is required");
  if (draft.contentLanguages === undefined)
    withoutLegacyStreamRule.push("contentLanguages is required");
  if (draft.boardId !== undefined && draft.grade !== undefined) {
    const configured = catalogueStreamsFor(catalogue, draft.boardId, draft.grade);
    if (configured === null) {
      if (catalogue.gradeConfigs.some((g) => g.boardId === draft.boardId)) {
        withoutLegacyStreamRule.push("grade is not available for the selected board");
      }
    } else if (configured.length > 0) {
      if (draft.streamId === undefined || draft.streamId === null) {
        withoutLegacyStreamRule.push("streamId is required for the selected board and class");
      } else if (!configured.includes(draft.streamId)) {
        withoutLegacyStreamRule.push("streamId is not configured for the selected board and class");
      }
    } else if (draft.streamId !== undefined && draft.streamId !== null) {
      withoutLegacyStreamRule.push("streamId is not configured for the selected board and class");
    }
  }
  if (withoutLegacyStreamRule.length > 0) {
    return { valid: false, errors: withoutLegacyStreamRule };
  }
  return {
    valid: true,
    profile: {
      learningProgram: "school",
      boardId: draft.boardId as string,
      grade: draft.grade as number,
      streamId: draft.streamId ?? null,
      interfaceLanguage: draft.interfaceLanguage as string,
      contentLanguages: draft.contentLanguages as string[],
      learningPreferences: draft.learningPreferences ?? [],
    },
  };
}

/** Grade → theme mapping (mirrors `src/themes/grade-theme.ts`; parity-tested). */
export const THEME_ID_BY_GRADE: Readonly<Record<number, string>> = {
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

export function themeIdForGrade(grade: number): string {
  return THEME_ID_BY_GRADE[grade] ?? "young-explorers";
}

/** First-release content scope (mirrors `src/config/mvp.ts`). */
export const MVP_SUBJECT_IDS = ["mathematics", "science"] as const;

export function getCurriculumAvailability(
  boardId: string,
  grade: number,
): { available: boolean; subjects: { id: string; status: "available" | "planned" }[] } {
  const available = boardId === "cbse" && grade >= 6 && grade <= 8;
  return {
    available,
    subjects: MVP_SUBJECT_IDS.map((id) => ({
      id,
      status: available ? ("available" as const) : ("planned" as const),
    })),
  };
}

export interface AcademicDraft {
  learningProgram?: string;
  boardId?: string;
  grade?: number;
  streamId?: string | null;
  interfaceLanguage?: string;
  contentLanguages?: string[];
  learningPreferences?: string[];
}

export interface ValidatedAcademicProfile {
  learningProgram: "school";
  boardId: string;
  grade: number;
  streamId: string | null;
  interfaceLanguage: string;
  contentLanguages: string[];
  learningPreferences: string[];
}

function isOneOf(value: unknown, allowed: readonly string[]): value is string {
  return typeof value === "string" && allowed.includes(value);
}

/**
 * Validate a partial draft (for save-progress). Only provided fields are
 * checked; unknown fields are rejected by the caller's strict schema.
 * Cross-field rules (stream vs grade) are checked when both are present.
 */
export function validateAcademicDraft(draft: AcademicDraft): string[] {
  const errors: string[] = [];

  if (draft.learningProgram !== undefined && draft.learningProgram !== "school") {
    errors.push("learningProgram must be 'school' (competitive programs are coming soon)");
  }
  if (draft.boardId !== undefined && !isOneOf(draft.boardId, ACADEMIC_BOARD_IDS)) {
    errors.push("boardId is not a supported board");
  }
  if (draft.grade !== undefined) {
    if (!Number.isInteger(draft.grade) || draft.grade < 1 || draft.grade > 12) {
      errors.push("grade must be an integer between 1 and 12");
    }
  }
  if (draft.streamId !== undefined && draft.streamId !== null) {
    if (!isOneOf(draft.streamId, SENIOR_SECONDARY_STREAMS)) {
      errors.push("streamId is not a supported senior-secondary stream");
    }
  }
  if (
    draft.grade !== undefined &&
    draft.streamId !== undefined &&
    draft.grade >= 1 &&
    draft.grade <= 10 &&
    draft.streamId !== null
  ) {
    errors.push("streamId applies only to Classes 11-12");
  }
  if (
    draft.interfaceLanguage !== undefined &&
    !isOneOf(draft.interfaceLanguage, INTERFACE_LANGUAGES)
  ) {
    errors.push("interfaceLanguage must be 'en' or 'hi'");
  }
  if (draft.contentLanguages !== undefined) {
    if (!Array.isArray(draft.contentLanguages) || draft.contentLanguages.length === 0) {
      errors.push("contentLanguages must be a non-empty list");
    } else if (draft.contentLanguages.some((l) => !isOneOf(l, CONTENT_LANGUAGES))) {
      errors.push("contentLanguages may only include 'en' and 'hi'");
    } else if (new Set(draft.contentLanguages).size !== draft.contentLanguages.length) {
      errors.push("contentLanguages must not contain duplicates");
    }
  }
  if (draft.learningPreferences !== undefined) {
    if (!Array.isArray(draft.learningPreferences)) {
      errors.push("learningPreferences must be a list");
    } else if (
      draft.learningPreferences.some((p) => !isOneOf(p, LEARNING_PREFERENCE_IDS))
    ) {
      errors.push("learningPreferences contains an unsupported preference");
    } else if (new Set(draft.learningPreferences).size !== draft.learningPreferences.length) {
      errors.push("learningPreferences must not contain duplicates");
    }
  }
  return errors;
}

/** Validate a complete profile for onboarding completion. */
export function validateCompleteProfile(
  draft: AcademicDraft,
): { valid: true; profile: ValidatedAcademicProfile } | { valid: false; errors: string[] } {
  const errors = validateAcademicDraft(draft);
  if (draft.boardId === undefined) errors.push("boardId is required");
  if (draft.grade === undefined) errors.push("grade is required");
  if (draft.interfaceLanguage === undefined) errors.push("interfaceLanguage is required");
  if (draft.contentLanguages === undefined) errors.push("contentLanguages is required");
  if (
    draft.grade !== undefined &&
    draft.grade >= 11 &&
    draft.grade <= 12 &&
    (draft.streamId === undefined || draft.streamId === null)
  ) {
    errors.push("streamId is required for Classes 11-12");
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return {
    valid: true,
    profile: {
      learningProgram: "school",
      boardId: draft.boardId as string,
      grade: draft.grade as number,
      streamId: draft.streamId ?? null,
      interfaceLanguage: draft.interfaceLanguage as string,
      contentLanguages: draft.contentLanguages as string[],
      learningPreferences: draft.learningPreferences ?? [],
    },
  };
}
