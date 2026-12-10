import { describe, expect, it } from "vitest";
import { GRADE_IDS, LEARNING_THEME_IDS } from "@/types";
import {
  GRADE_THEME_MAP,
  getThemeForGrade,
  getThemeIdForGrade,
  isGrade,
  isLearningThemeId,
  LEARNING_THEMES,
  parseGrade,
  tryGetThemeIdForGrade,
} from "@/themes";

describe("grade-to-theme mapping", () => {
  it.each([
    [1, "little-explorers"],
    [2, "little-explorers"],
    [3, "little-explorers"],
    [4, "young-explorers"],
    [5, "young-explorers"],
    [6, "young-explorers"],
    [7, "knowledge-champions"],
    [8, "knowledge-champions"],
    [9, "knowledge-champions"],
    [10, "future-achievers"],
    [11, "future-achievers"],
    [12, "future-achievers"],
  ] as const)("maps class %i to %s", (grade, expectedTheme) => {
    expect(getThemeIdForGrade(grade)).toBe(expectedTheme);
  });

  it("covers every supported grade exactly once", () => {
    for (const grade of GRADE_IDS) {
      const matchingThemes = LEARNING_THEME_IDS.filter((themeId) => {
        const [minGrade, maxGrade] = LEARNING_THEMES[themeId].gradeRange;
        return grade >= minGrade && grade <= maxGrade;
      });

      expect(matchingThemes).toHaveLength(1);
      expect(GRADE_THEME_MAP[grade]).toBe(matchingThemes[0]);
    }
  });

  it("keeps theme grade ranges aligned with the explicit mapping", () => {
    for (const themeId of LEARNING_THEME_IDS) {
      const [minGrade, maxGrade] = LEARNING_THEMES[themeId].gradeRange;

      for (let grade = minGrade; grade <= maxGrade; grade += 1) {
        expect(getThemeIdForGrade(grade)).toBe(themeId);
      }
    }
  });

  it("returns the full theme definition for a valid grade", () => {
    expect(getThemeForGrade(6).id).toBe("young-explorers");
    expect(getThemeForGrade(10).name).toBe("Future Achievers");
  });

  it("accepts numeric strings from form input", () => {
    expect(parseGrade("7")).toBe(7);
    expect(parseGrade(" 12 ")).toBe(12);
    expect(getThemeIdForGrade("8")).toBe("knowledge-champions");
  });

  it.each([
    0,
    13,
    -1,
    6.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "",
    "   ",
    "abc",
    "6.5",
    "-1",
    "13",
  ])("rejects invalid numeric grade %s", (invalidGrade) => {
    expect(parseGrade(invalidGrade)).toBeNull();
    expect(tryGetThemeIdForGrade(invalidGrade)).toBeNull();
    expect(() => getThemeIdForGrade(invalidGrade)).toThrow(RangeError);
  });

  it.each([null, undefined, {}, [], true, false])(
    "rejects non-numeric grade %s",
    (invalidGrade) => {
      expect(parseGrade(invalidGrade)).toBeNull();
      expect(tryGetThemeIdForGrade(invalidGrade)).toBeNull();
      expect(() => getThemeIdForGrade(invalidGrade)).toThrow(RangeError);
    },
  );

  it("narrows valid grades and theme identifiers", () => {
    expect(isGrade(1)).toBe(true);
    expect(isGrade(12)).toBe(true);
    expect(isGrade(0)).toBe(false);
    expect(isGrade("7")).toBe(false);

    expect(isLearningThemeId("future-achievers")).toBe(true);
    expect(isLearningThemeId("unknown-theme")).toBe(false);
  });
});
