import { describe, expect, test } from "vitest";
import { gradeObjectiveAnswer } from "../../functions/src/modules/learning/grading";
import {
  evaluateBadges,
  learningDayKey,
  levelForXp,
} from "../../functions/src/modules/learning/gamification-config";

describe("objective grading", () => {
  test("single + multiple MCQ exact-set semantics", () => {
    expect(gradeObjectiveAnswer("single_mcq", { correctOptionIds: ["a"] }, "a").kind).toBe("correct");
    expect(gradeObjectiveAnswer("single_mcq", { correctOptionIds: ["a"] }, "b").kind).toBe("incorrect");
    expect(gradeObjectiveAnswer("multiple_mcq", { correctOptionIds: ["a", "c"] }, ["c", "a"]).kind).toBe("correct");
    expect(gradeObjectiveAnswer("multiple_mcq", { correctOptionIds: ["a", "c"] }, ["a"]).kind).toBe("incorrect");
    expect(gradeObjectiveAnswer("multiple_mcq", { correctOptionIds: ["a", "c"] }, ["a", "b"]).kind).toBe("incorrect");
  });

  test("true/false, numerical tolerance, fill-blank normalization", () => {
    expect(gradeObjectiveAnswer("true_false", { correctBoolean: true }, true).kind).toBe("correct");
    expect(gradeObjectiveAnswer("true_false", { correctBoolean: true }, false).kind).toBe("incorrect");
    expect(gradeObjectiveAnswer("numerical", { acceptedNumeric: 42, tolerance: 0 }, 42).kind).toBe("correct");
    expect(gradeObjectiveAnswer("numerical", { acceptedNumeric: 42, tolerance: 0.5 }, 41.6).kind).toBe("correct");
    expect(gradeObjectiveAnswer("numerical", { acceptedNumeric: 42, tolerance: 0 }, 41).kind).toBe("incorrect");
    expect(gradeObjectiveAnswer("fill_blank", { acceptedAnswers: ["New Delhi"] }, "  new   delhi ").kind).toBe("correct");
    expect(gradeObjectiveAnswer("fill_blank", { acceptedAnswers: ["New Delhi"] }, "Mumbai").kind).toBe("incorrect");
  });

  test("subjective is pending manual; empty answers are unanswered", () => {
    expect(gradeObjectiveAnswer("short_answer", { modelAnswer: "x".repeat(12) }, "something").kind).toBe("pending_manual");
    expect(gradeObjectiveAnswer("long_answer", {}, "").kind).toBe("unanswered");
    expect(gradeObjectiveAnswer("single_mcq", { correctOptionIds: ["a"] }, null).kind).toBe("unanswered");
  });
});

describe("gamification config helpers", () => {
  test("levels advance at thresholds", () => {
    expect(levelForXp(0).level).toBe(1);
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(5000).level).toBe(8);
    expect(levelForXp(5000).nextLevelXp).toBeNull();
  });

  test("badge eligibility from counters only", () => {
    const base = {
      lessonsCompleted: 0,
      videosCompleted: 0,
      quizzesSubmitted: 0,
      perfectScores: 0,
      chaptersCompleted: 0,
      distinctSubjectsCompleted: 0,
      learnerDaysCount: 0,
      currentStreak: 0,
      bookmarksCreated: 0,
    };
    expect(evaluateBadges(base)).toEqual([]);
    expect(evaluateBadges({ ...base, videosCompleted: 1 })).toEqual(["first-lesson"]);
    expect(
      evaluateBadges({ ...base, quizzesSubmitted: 1, perfectScores: 1, chaptersCompleted: 1, bookmarksCreated: 5 }),
    ).toEqual(expect.arrayContaining(["first-quiz", "perfect-score", "chapter-champion", "book-explorer"]));
    expect(evaluateBadges({ ...base, currentStreak: 7, learnerDaysCount: 9 })).toEqual(
      expect.arrayContaining(["consistent-learner", "seven-day-goal"]),
    );
  });

  test("IST learning day key rolls over at Kolkata midnight (05:30 UTC)", () => {
    // 2026-01-01T18:29Z = 2026-01-01 23:59 IST; 18:30Z = 2026-01-02 00:00 IST.
    expect(learningDayKey(new Date("2026-01-01T18:29:00Z"))).toBe("2026-01-01");
    expect(learningDayKey(new Date("2026-01-01T18:30:00Z"))).toBe("2026-01-02");
  });
});
