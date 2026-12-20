import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import {
  PUBLIC_CALLABLES,
  isSparkAllowedCallable,
  STORAGE_DEPENDENT_CALLABLES,
} from "@/server/backend-guard";
import {
  evaluateBadges,
  levelForXp,
  learningDayKey,
  addDaysToKey,
} from "../../functions/src/modules/learning/gamification-config";

test("every Phase 7 handler is private, Spark allowed and storage independent", () => {
  const source = ["assessments", "assessment-editor"]
    .map((file) => readFileSync("functions/src/modules/learning/" + file + ".ts", "utf8"))
    .join("\n");
  const names = [...source.matchAll(/export const (\w+)\s*=\s*onCall\(/g)].map(
    (match) => match[1]!,
  );
  expect(new Set(names).size).toBe(19);
  expect(names).toEqual(
    expect.arrayContaining([
      "createAssessment",
      "publishAssessment",
      "archiveAssessment",
      "listAdminAssessments",
      "manageAssessment",
    ]),
  );
  for (const name of names) {
    expect(isSparkAllowedCallable(name), name).toBe(true);
    expect(PUBLIC_CALLABLES.has(name), name).toBe(false);
    expect(STORAGE_DEPENDENT_CALLABLES.has(name), name).toBe(false);
  }
});

test("IST midnight rolls over at 18:30 UTC across years and leap days", () => {
  expect(learningDayKey(new Date("2024-12-31T18:29:59.999Z"))).toBe("2024-12-31");
  expect(learningDayKey(new Date("2024-12-31T18:30:00.000Z"))).toBe("2025-01-01");
  expect(addDaysToKey("2024-03-01", -1)).toBe("2024-02-29");
});

test("level changes only at the configured thresholds", () => {
  const thresholds = [0, 100, 300, 600, 1000, 1800, 3000, 5000];
  thresholds.forEach((xp, index) => {
    if (index) expect(levelForXp(xp - 1).level).toBe(index);
    expect(levelForXp(xp)).toMatchObject({
      level: index + 1,
      nextLevelXp: thresholds[index + 1] ?? null,
    });
  });
});

test("all badge criteria have a lower boundary", () => {
  const below = {
    lessonsCompleted: 0,
    videosCompleted: 0,
    quizzesSubmitted: 0,
    perfectScores: 0,
    chaptersCompleted: 0,
    distinctSubjectsCompleted: 2,
    learnerDaysCount: 6,
    currentStreak: 6,
    bookmarksCreated: 4,
  };
  expect(evaluateBadges(below)).toEqual([]);
  for (const [field, badge] of Object.entries({
    lessonsCompleted: "first-lesson",
    videosCompleted: "first-lesson",
    quizzesSubmitted: "first-quiz",
    perfectScores: "perfect-score",
    chaptersCompleted: "chapter-champion",
    distinctSubjectsCompleted: "subject-explorer",
    learnerDaysCount: "consistent-learner",
    currentStreak: "seven-day-goal",
    bookmarksCreated: "book-explorer",
  }))
    expect(evaluateBadges({ ...below, [field]: below[field as keyof typeof below] + 1 })).toEqual([
      badge,
    ]);
});
