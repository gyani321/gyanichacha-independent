import type { IconName } from "@/components/ui/icons";
import type { SubjectNameKey } from "@/i18n/content";

/**
 * Synthetic preview data for the public dashboard demonstrations.
 *
 * Nothing here is written to Firebase and no value belongs to a real student.
 * Numbers are intentionally small and readable; the UI marks them as demo data.
 */
export interface PreviewSubject {
  readonly id: string;
  readonly nameKey: SubjectNameKey;
  readonly icon: IconName;
  readonly progress: number;
  readonly lessons: number;
}

export const LITTLE_EXPLORER_SUBJECTS: readonly PreviewSubject[] = [
  { id: "math", nameKey: "mathematics", icon: "math", progress: 62, lessons: 8 },
  { id: "english", nameKey: "english", icon: "reading", progress: 48, lessons: 6 },
  { id: "evs", nameKey: "evs", icon: "globe", progress: 35, lessons: 5 },
  { id: "art", nameKey: "art", icon: "sparkles", progress: 72, lessons: 4 },
];

export const YOUNG_EXPLORER_SUBJECTS: readonly PreviewSubject[] = [
  { id: "math", nameKey: "mathematics", icon: "math", progress: 58, lessons: 9 },
  { id: "science", nameKey: "science", icon: "science", progress: 44, lessons: 7 },
  { id: "english", nameKey: "english", icon: "reading", progress: 70, lessons: 6 },
];

export const CHAMPION_MASTERY: readonly PreviewSubject[] = [
  { id: "math", nameKey: "mathematics", icon: "math", progress: 78, lessons: 12 },
  { id: "science", nameKey: "science", icon: "science", progress: 64, lessons: 10 },
  { id: "english", nameKey: "english", icon: "reading", progress: 52, lessons: 8 },
];

export const ACHIEVER_SUBJECTS: readonly PreviewSubject[] = [
  { id: "math", nameKey: "mathematics", icon: "math", progress: 82, lessons: 14 },
  { id: "science", nameKey: "science", icon: "science", progress: 74, lessons: 12 },
  { id: "english", nameKey: "english", icon: "reading", progress: 61, lessons: 9 },
];

export interface LeaderboardRow {
  readonly key: "puzzle" | "orbit" | "ninja" | "quill";
  readonly xp: number;
}

/** Synthetic nicknames only. Scores are fabricated for layout review. */
export const CHAMPION_LEADERBOARD: readonly LeaderboardRow[] = [
  { key: "puzzle", xp: 3120 },
  { key: "orbit", xp: 2310 },
  { key: "ninja", xp: 2150 },
  { key: "quill", xp: 1980 },
];

export const CHAMPION_DEMO_XP = 2480;

export type ChampionLeaderboardRow =
  | { readonly key: LeaderboardRow["key"]; readonly xp: number; readonly demo: false }
  | { readonly key: "you"; readonly xp: number; readonly demo: true };

/**
 * Merges the demo learner into the synthetic ranking so the displayed rank is
 * always derived from the scores. No real student is represented.
 */
export function getChampionLeaderboard(): readonly ChampionLeaderboardRow[] {
  const rows: ChampionLeaderboardRow[] = [
    ...CHAMPION_LEADERBOARD.map((row) => ({ ...row, demo: false as const })),
    { key: "you", xp: CHAMPION_DEMO_XP, demo: true },
  ];

  return rows.sort((a, b) => b.xp - a.xp);
}

/** Weekly practice marks out of 100 for the achiever mock chart. */
export const ACHIEVER_MOCK_SCORES = [
  { key: "mock1", value: 68 },
  { key: "mock2", value: 74 },
  { key: "mock3", value: 78 },
] as const;

/** Confidence percentages paired (by index) with achiever weak topics. */
export const ACHIEVER_WEAK_PROGRESS = [38, 51] as const;

/** Sample study-calendar marks: study-session days and practice-test days in a 20-day grid. */
export const ACHIEVER_CALENDAR_STUDY_DAYS = [1, 3, 4, 6, 8, 10, 11, 13, 15, 17, 18];
export const ACHIEVER_CALENDAR_MOCK_DAYS = [5, 12, 19];

export const LITTLE_STARS = { earned: 12, total: 15 } as const;

/** Minutes practised per weekday, synthetic. */
export const LITTLE_WEEK = [12, 8, 15, 20, 10] as const;

export const DEMO_COINS = 180;
