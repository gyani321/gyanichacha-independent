/**
 * Gamification policy configuration (Phase 7). Pure constants — the single
 * place XP/coin rules, levels, badges, and rewards are defined. Admin UI
 * reads these via `getGamificationConfig`; changing policy = editing here
 * (historical ledger rows are never rewritten).
 */

export const XP_RULES = {
  videoComplete: 20,
  lessonComplete: 15,
  topicComplete: 30,
  chapterComplete: 50,
  correctAnswer: 10,
  perfectScore: 50,
  dailyGoal: 25,
  sevenDayStreak: 100,
} as const;

export const COIN_RULES = {
  videoComplete: 5,
  lessonComplete: 3,
  topicComplete: 10,
  chapterComplete: 15,
  correctAnswer: 2,
  perfectScore: 10,
  dailyGoal: 5,
  sevenDayStreak: 25,
} as const;

/** Correct-answer XP stops being awarded after this per IST day. */
export const QUIZ_DAILY_XP_CAP = 200;
/** XP earned within one IST learning day that triggers the daily-goal bonus. */
export const DAILY_GOAL_XP = XP_RULES.dailyGoal;
export const LEARNING_TIMEZONE = "Asia/Kolkata";

export interface LevelDefinition {
  readonly minXp: number;
  readonly name: string;
}

export const LEVELS: readonly LevelDefinition[] = [
  { minXp: 0, name: "Starter" },
  { minXp: 100, name: "Explorer" },
  { minXp: 300, name: "Learner" },
  { minXp: 600, name: "Scholar" },
  { minXp: 1000, name: "Achiever" },
  { minXp: 1800, name: "Champion" },
  { minXp: 3000, name: "Master" },
  { minXp: 5000, name: "Legend" },
];

export function levelForXp(xp: number): { level: number; name: string; nextLevelXp: number | null } {
  let level = 1;
  let name = LEVELS[0]!.name;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i]!.minXp) {
      level = i + 1;
      name = LEVELS[i]!.name;
    }
  }
  const next = LEVELS[level];
  return { level, name, nextLevelXp: next ? next.minXp : null };
}

export interface BadgeDefinition {
  readonly id: string;
  readonly criteria: string;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  { id: "first-lesson", criteria: "Complete one video, lesson, note or resource." },
  { id: "first-quiz", criteria: "Submit one assessment." },
  { id: "perfect-score", criteria: "Score full marks on an objectively graded assessment." },
  { id: "chapter-champion", criteria: "Complete every required resource in a chapter." },
  { id: "subject-explorer", criteria: "Complete learning in three different subjects." },
  { id: "consistent-learner", criteria: "Learn on seven different days." },
  { id: "seven-day-goal", criteria: "Reach a seven-day learning streak." },
  { id: "book-explorer", criteria: "Bookmark five lessons." },
];

export interface BadgeCounters {
  readonly lessonsCompleted: number;
  readonly videosCompleted: number;
  readonly quizzesSubmitted: number;
  readonly perfectScores: number;
  readonly chaptersCompleted: number;
  readonly distinctSubjectsCompleted: number;
  readonly learnerDaysCount: number;
  readonly currentStreak: number;
  readonly bookmarksCreated: number;
}

/** Pure badge eligibility from recorded counters (unit-tested). */
export function evaluateBadges(counters: BadgeCounters): string[] {
  const earned: string[] = [];
  if (counters.lessonsCompleted + counters.videosCompleted >= 1) earned.push("first-lesson");
  if (counters.quizzesSubmitted >= 1) earned.push("first-quiz");
  if (counters.perfectScores >= 1) earned.push("perfect-score");
  if (counters.chaptersCompleted >= 1) earned.push("chapter-champion");
  if (counters.distinctSubjectsCompleted >= 3) earned.push("subject-explorer");
  if (counters.learnerDaysCount >= 7) earned.push("consistent-learner");
  if (counters.currentStreak >= 7) earned.push("seven-day-goal");
  if (counters.bookmarksCreated >= 5) earned.push("book-explorer");
  return earned;
}

export interface RewardDefinition {
  readonly id: string;
  readonly coins: number;
  readonly kind: "bonus-practice" | "collectible" | "profile";
}

export const REWARD_CATALOGUE: readonly RewardDefinition[] = [
  { id: "bonus-practice-set", coins: 50, kind: "bonus-practice" },
  { id: "revision-pack", coins: 30, kind: "collectible" },
  { id: "explorer-badge-pack", coins: 40, kind: "collectible" },
  { id: "profile-frame", coins: 20, kind: "profile" },
];

/** IST calendar date (YYYY-MM-DD) for a timestamp — authoritative server day. */
export function learningDayKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LEARNING_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d! + days));
  return date.toISOString().slice(0, 10);
}
