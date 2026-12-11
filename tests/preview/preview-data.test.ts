import { describe, expect, it } from "vitest";
import { SUBJECT_NAME_KEYS } from "@/i18n/content";
import {
  ACHIEVER_MOCK_SCORES,
  ACHIEVER_SUBJECTS,
  CHAMPION_DEMO_XP,
  CHAMPION_LEADERBOARD,
  CHAMPION_MASTERY,
  DEMO_COINS,
  LITTLE_EXPLORER_SUBJECTS,
  LITTLE_STARS,
  LITTLE_WEEK,
  YOUNG_EXPLORER_SUBJECTS,
  getChampionLeaderboard,
} from "@/data/preview/dashboard-data";

const SUBJECT_DATASETS = [
  ["little", LITTLE_EXPLORER_SUBJECTS],
  ["young", YOUNG_EXPLORER_SUBJECTS],
  ["champions", CHAMPION_MASTERY],
  ["achievers", ACHIEVER_SUBJECTS],
] as const;

describe("synthetic preview data", () => {
  it.each(SUBJECT_DATASETS)("keeps %s subjects unique and valid", (_name, subjects) => {
    const ids = subjects.map((subject) => subject.id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const subject of subjects) {
      expect(SUBJECT_NAME_KEYS).toContain(subject.nameKey);
      expect(Number.isInteger(subject.progress)).toBe(true);
      expect(subject.progress).toBeGreaterThanOrEqual(0);
      expect(subject.progress).toBeLessThanOrEqual(100);
      expect(subject.lessons).toBeGreaterThan(0);
    }
  });

  it("merges the demo learner into a descending synthetic leaderboard", () => {
    const rows = getChampionLeaderboard();
    const demoIndex = rows.findIndex((row) => row.demo);

    expect(rows).toHaveLength(CHAMPION_LEADERBOARD.length + 1);
    expect(demoIndex).toBe(1);
    expect(rows[demoIndex]?.xp).toBe(CHAMPION_DEMO_XP);

    for (let index = 1; index < rows.length; index += 1) {
      expect(rows[index - 1]!.xp).toBeGreaterThanOrEqual(rows[index]!.xp);
    }

    for (const row of rows) {
      expect(Number.isInteger(row.xp)).toBe(true);
      expect(row.xp).toBeGreaterThan(0);
    }
  });

  it("keeps synthetic nicknames unique and separate from the demo learner", () => {
    const keys = CHAMPION_LEADERBOARD.map((row) => row.key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain("you");
    expect(CHAMPION_DEMO_XP).toBeGreaterThan(0);
  });

  it("keeps mock scores inside the percentage range and labelled", () => {
    expect(ACHIEVER_MOCK_SCORES).toHaveLength(3);

    for (const score of ACHIEVER_MOCK_SCORES) {
      expect(Number.isInteger(score.value)).toBe(true);
      expect(score.value).toBeGreaterThanOrEqual(0);
      expect(score.value).toBeLessThanOrEqual(100);
    }
  });

  it("keeps star, coin and week values internally consistent", () => {
    expect(LITTLE_STARS.earned).toBeGreaterThanOrEqual(0);
    expect(LITTLE_STARS.earned).toBeLessThanOrEqual(LITTLE_STARS.total);
    expect(LITTLE_STARS.total).toBeGreaterThan(0);
    expect(LITTLE_WEEK).toHaveLength(5);
    expect(LITTLE_WEEK.every((value) => value >= 0)).toBe(true);
    expect(Number.isInteger(DEMO_COINS)).toBe(true);
    expect(DEMO_COINS).toBeGreaterThan(0);
  });
});
