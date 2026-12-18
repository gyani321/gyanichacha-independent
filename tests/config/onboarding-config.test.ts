import { describe, expect, test } from "vitest";
import {
  ONBOARDING_BOARD_IDS,
  ONBOARDING_CONTENT_LANGUAGES,
  ONBOARDING_INTERFACE_LANGUAGES,
  LEARNING_PREFERENCE_IDS,
  SENIOR_SECONDARY_STREAMS,
  isCurriculumContentAvailable,
  isStreamRequiredGrade,
} from "@/config/onboarding";
import { getThemeIdForGrade } from "@/themes";
import {
  ACADEMIC_BOARD_IDS,
  CONTENT_LANGUAGES,
  INTERFACE_LANGUAGES,
  LEARNING_PREFERENCE_IDS as FN_PREFERENCES,
  SENIOR_SECONDARY_STREAMS as FN_STREAMS,
  catalogueIsEmpty,
  catalogueStreamsFor,
  getCurriculumAvailability,
  themeIdForGrade,
  validateCompleteProfile,
  validateCompleteProfileCatalogue,
  validateDraftAgainstCatalogue,
} from "../../functions/src/modules/accounts/academic-config";

describe("onboarding configuration parity (client vs Functions)", () => {
  test("board, stream, language and preference lists match", () => {
    expect([...ONBOARDING_BOARD_IDS]).toEqual([...ACADEMIC_BOARD_IDS]);
    expect([...SENIOR_SECONDARY_STREAMS]).toEqual([...FN_STREAMS]);
    expect([...ONBOARDING_INTERFACE_LANGUAGES]).toEqual([...INTERFACE_LANGUAGES]);
    expect([...ONBOARDING_CONTENT_LANGUAGES]).toEqual([...CONTENT_LANGUAGES]);
    expect([...LEARNING_PREFERENCE_IDS]).toEqual([...FN_PREFERENCES]);
  });

  test("stream is required only for Classes 11-12", () => {
    expect(isStreamRequiredGrade(10)).toBe(false);
    expect(isStreamRequiredGrade(11)).toBe(true);
    expect(isStreamRequiredGrade(12)).toBe(true);
  });

  test("curriculum content availability reflects the MVP scope honestly", () => {
    expect(isCurriculumContentAvailable("cbse", 6)).toBe(true);
    expect(isCurriculumContentAvailable("cbse", 8)).toBe(true);
    expect(isCurriculumContentAvailable("cbse", 9)).toBe(false);
    expect(isCurriculumContentAvailable("icse", 7)).toBe(false);
  });

  test("theme resolution covers all 12 grades (presentation only, never eligibility)", () => {
    const expected = [
      "little-explorers",
      "little-explorers",
      "little-explorers",
      "young-explorers",
      "young-explorers",
      "young-explorers",
      "knowledge-champions",
      "knowledge-champions",
      "knowledge-champions",
      "future-achievers",
      "future-achievers",
      "future-achievers",
    ];
    for (let grade = 1; grade <= 12; grade++) {
      expect(getThemeIdForGrade(grade)).toBe(expected[grade - 1]);
      // Server mirror must resolve identically (dashboard callable).
      expect(themeIdForGrade(grade)).toBe(expected[grade - 1]);
    }
  });

  test("server curriculum availability matches the MVP scope", () => {
    expect(getCurriculumAvailability("cbse", 7)).toEqual({
      available: true,
      subjects: [
        { id: "mathematics", status: "available" },
        { id: "science", status: "available" },
      ],
    });
    expect(getCurriculumAvailability("cbse", 11).available).toBe(false);
    expect(getCurriculumAvailability("icse", 7).available).toBe(false);
    expect(getCurriculumAvailability("icse", 7).subjects[0]?.status).toBe("planned");
  });

  test("server validation rejects invalid academic combinations", () => {
    const base = {
      learningProgram: "school",
      boardId: "cbse",
      interfaceLanguage: "en",
      contentLanguages: ["en"],
    };
    expect(validateCompleteProfile({ ...base, grade: 7 }).valid).toBe(true);
    expect(validateCompleteProfile({ ...base, grade: 13 }).valid).toBe(false);
    expect(validateCompleteProfile({ ...base, grade: 7, boardId: "hogwarts" }).valid).toBe(false);
    expect(validateCompleteProfile({ ...base, grade: 7, streamId: "science" }).valid).toBe(false);
    expect(validateCompleteProfile({ ...base, grade: 11 }).valid).toBe(false);
    expect(validateCompleteProfile({ ...base, grade: 11, streamId: "science" }).valid).toBe(true);
    expect(validateCompleteProfile({ ...base, grade: 7, learningProgram: "jee-main" }).valid).toBe(
      false,
    );
    expect(validateCompleteProfile({ ...base, grade: 7, contentLanguages: ["mr"] }).valid).toBe(
      false,
    );
    expect(
      validateCompleteProfile({ ...base, grade: 7, learningPreferences: ["xp-farming"] }).valid,
    ).toBe(false);
  });
});

describe("Phase 5J.5 catalogue validation", () => {
  const catalogue = {
    boards: [{ id: "test-board" }],
    gradeConfigs: [
      { boardId: "test-board", grade: 5, streamIds: [] },
      { boardId: "test-board", grade: 11, streamIds: ["science"] },
      { boardId: "test-board", grade: 4, streamIds: ["science", "commerce"] },
    ],
    streams: [{ id: "science" }, { id: "commerce" }],
  };
  const base = {
    learningProgram: "school",
    boardId: "test-board",
    interfaceLanguage: "en",
    contentLanguages: ["en"],
  };

  test.each(Array.from({length:12},(_,i)=>i+1))("accepts configured class %i without lessons",grade=>{
    const config={...catalogue,gradeConfigs:[{boardId:base.boardId,grade,streamIds:grade>=11?["science"]:[]}]};
    const draft={...base,grade};
    expect(validateCompleteProfileCatalogue(draft,config).valid).toBe(grade<11);
    expect(validateCompleteProfileCatalogue({...draft,streamId:"science"},config).valid).toBe(grade>=11);
    expect(validateCompleteProfileCatalogue(draft,{...config,gradeConfigs:[]}).valid).toBe(false);
  });

  test("catalogue helpers resolve configured streams", () => {
    expect(catalogueIsEmpty({ boards: [], gradeConfigs: [], streams: [] })).toBe(true);
    expect(catalogueIsEmpty(catalogue)).toBe(false);
    expect(catalogueStreamsFor(catalogue, "test-board", 5)).toEqual([]);
    expect(catalogueStreamsFor(catalogue, "test-board", 11)).toEqual(["science"]);
    expect(catalogueStreamsFor(catalogue, "test-board", 7)).toBeNull();
  });

  test("stream required exactly when configured (incl. grade 4 legacy config)", () => {
    expect(validateCompleteProfileCatalogue({ ...base, grade: 5 }, catalogue).valid).toBe(true);
    expect(
      validateCompleteProfileCatalogue({ ...base, grade: 5, streamId: "science" }, catalogue).valid,
    ).toBe(false);
    expect(validateCompleteProfileCatalogue({ ...base, grade: 11 }, catalogue).valid).toBe(false);
    expect(
      validateCompleteProfileCatalogue({ ...base, grade: 11, streamId: "commerce" }, catalogue)
        .valid,
    ).toBe(false);
    expect(
      validateCompleteProfileCatalogue({ ...base, grade: 11, streamId: "science" }, catalogue)
        .valid,
    ).toBe(true);
    // Streams configured below Class 11 are honoured from the catalogue.
    expect(
      validateCompleteProfileCatalogue({ ...base, grade: 4, streamId: "science" }, catalogue)
        .valid,
    ).toBe(true);
  });

  test("unknown board/grade associations are rejected; draft checks are partial-safe", () => {
    expect(
      validateCompleteProfileCatalogue({ ...base, grade: 7 }, catalogue).valid,
    ).toBe(false);
    expect(
      validateCompleteProfileCatalogue({ ...base, boardId: "nope", grade: 5 }, catalogue).valid,
    ).toBe(false);
    expect(
      validateDraftAgainstCatalogue({ boardId: "test-board", grade: 7 }, catalogue).length,
    ).toBeGreaterThan(0);
    expect(
      validateDraftAgainstCatalogue({ boardId: "test-board", grade: 5 }, catalogue),
    ).toEqual([]);
    // Empty catalogue: legacy fallback applies (no catalogue errors).
    expect(
      validateDraftAgainstCatalogue(
        { boardId: "cbse", grade: 7 },
        { boards: [], gradeConfigs: [], streams: [] },
      ),
    ).toEqual([]);
  });
});
