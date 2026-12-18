import { describe, expect, it } from "vitest";
import { GRADE_IDS, LEARNING_THEME_IDS } from "@/types";
import { THEME_ORDER } from "@/config/navigation";
import { LEARNING_THEMES, getThemeIdForGrade } from "@/themes";

describe("theme presentation", () => {
  it("orders all known themes exactly once", () => {
    expect([...THEME_ORDER].sort()).toEqual([...LEARNING_THEME_IDS].sort());
    expect(new Set(THEME_ORDER).size).toBe(THEME_ORDER.length);
  });

  it("maps all twelve classes and leaves no grade without a theme", () => {
    for (const grade of GRADE_IDS) {
      expect(LEARNING_THEME_IDS).toContain(getThemeIdForGrade(grade));
    }
  });

  it("gives each theme a distinct palette class and navigation model", () => {
    const paletteClasses = LEARNING_THEME_IDS.map(
      (themeId) => LEARNING_THEMES[themeId].presentation.paletteClass,
    );
    const navigations = LEARNING_THEME_IDS.map(
      (themeId) => LEARNING_THEMES[themeId].presentation.navigation,
    );

    expect(new Set(paletteClasses).size).toBe(LEARNING_THEME_IDS.length);
    expect(new Set(navigations).size).toBe(LEARNING_THEME_IDS.length);

    for (const themeId of LEARNING_THEME_IDS) {
      expect(LEARNING_THEMES[themeId].presentation.paletteClass).toBe(`theme-${themeId}`);
    }
  });

  it("distinguishes focus, achievement style and brand mark presence per theme", () => {
    const focuses = LEARNING_THEME_IDS.map(
      (themeId) => LEARNING_THEMES[themeId].presentation.focus,
    );
    const achievementStyles = LEARNING_THEME_IDS.map(
      (themeId) => LEARNING_THEMES[themeId].presentation.achievementStyle,
    );
    const brandMarkPresence = LEARNING_THEME_IDS.map(
      (themeId) => LEARNING_THEMES[themeId].presentation.brandMarkPresence,
    );

    expect(new Set(focuses).size).toBe(LEARNING_THEME_IDS.length);
    expect(new Set(achievementStyles).size).toBe(LEARNING_THEME_IDS.length);
    expect(new Set(brandMarkPresence).size).toBe(LEARNING_THEME_IDS.length);
  });

  it("only allows a leaderboard where the visible copy declares it synthetic", () => {
    for (const themeId of LEARNING_THEME_IDS) {
      const leaderboard = LEARNING_THEMES[themeId].presentation.leaderboard;

      if (themeId === "knowledge-champions") {
        expect(leaderboard).toBe("private");
      } else {
        expect(leaderboard).toBe("none");
      }
    }
  });

  it("uses four semantic swatches for every theme", () => {
    for (const themeId of LEARNING_THEME_IDS) {
      const swatches = LEARNING_THEMES[themeId].presentation.swatches;

      expect(swatches).toHaveLength(4);
      for (const colour of swatches) {
        expect(colour).toMatch(/^var\(--color-[a-z-]+\)$/);
      }
    }
  });

  it("keeps grade ranges contiguous and non-overlapping", () => {
    const ranges = THEME_ORDER.map((themeId) => LEARNING_THEMES[themeId].gradeRange);

    expect(ranges[0][0]).toBe(1);
    expect(ranges[ranges.length - 1][1]).toBe(12);

    for (let index = 1; index < ranges.length; index += 1) {
      expect(ranges[index][0]).toBe(ranges[index - 1][1] + 1);
    }
  });
});
