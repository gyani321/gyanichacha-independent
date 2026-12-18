import type { LearningThemeId } from "@/types";
import type { LearningThemeDefinition } from "./types";

/**
 * The four age-adaptive experiences.
 *
 * Each theme re-maps semantic design tokens (`paletteClass`) and selects a
 * different navigation model, density, achievement style and brand mark presence.
 * They deliberately share components and data contracts.
 */
export const LEARNING_THEMES: Readonly<Record<LearningThemeId, LearningThemeDefinition>> = {
  "little-explorers": {
    id: "little-explorers",
    name: "Little Explorers",
    gradeRange: [1, 3],
    summary: "Soft, picture-led learning with large controls and a friendly guide.",
    designPrinciples: [
      "Pastel palette and generous spacing",
      "Picture-first activities with minimal text",
      "Personal achievements instead of public competition",
    ],
    presentation: {
      paletteClass: "theme-little-explorers",
      navigation: "picture-grid",
      density: "roomy",
      achievementStyle: "stars",
      focus: "comfort",
      motion: "gentle",
      brandMarkPresence: "prominent",
      swatches: [
        "var(--color-brand)",
        "var(--color-accent)",
        "var(--color-accent-soft)",
        "var(--color-brand-soft)",
      ],
      leaderboard: "none",
    },
  },
  "young-explorers": {
    id: "young-explorers",
    name: "Young Explorers",
    gradeRange: [4, 6],
    summary: "Adventure-based missions that turn practice into a learning journey.",
    designPrinciples: [
      "Learning maps and educational missions",
      "Friendly illustrations and playful motion",
      "Achievement collections with accessible navigation",
    ],
    presentation: {
      paletteClass: "theme-young-explorers",
      navigation: "mission-map",
      density: "balanced",
      achievementStyle: "badges",
      focus: "adventure",
      motion: "playful",
      brandMarkPresence: "friendly",
      swatches: [
        "var(--color-brand)",
        "var(--color-accent)",
        "var(--color-accent-soft)",
        "var(--color-brand-soft)",
      ],
      leaderboard: "none",
    },
  },
  "knowledge-champions": {
    id: "knowledge-champions",
    name: "Knowledge Champions",
    gradeRange: [7, 9],
    summary: "A modern gamified dashboard built around subject mastery and progress.",
    designPrinciples: [
      "XP, badges and optional academic leaderboards",
      "Interactive progress charts",
      "Academic challenges without excessive pressure",
    ],
    presentation: {
      paletteClass: "theme-knowledge-champions",
      navigation: "sidebar-dashboard",
      density: "balanced",
      achievementStyle: "levels",
      focus: "mastery",
      motion: "snappy",
      brandMarkPresence: "accent",
      swatches: [
        "var(--color-brand)",
        "var(--color-accent)",
        "var(--color-accent-soft)",
        "var(--color-brand-soft)",
      ],
      leaderboard: "private",
    },
  },
  "future-achievers": {
    id: "future-achievers",
    name: "Future Achievers",
    gradeRange: [10, 12],
    summary: "A focused, exam-oriented experience for revision and academic planning.",
    designPrinciples: [
      "Study planners and mock-test analysis",
      "Detailed progress and revision tools",
      "Minimal distraction with career exploration",
    ],
    presentation: {
      paletteClass: "theme-future-achievers",
      navigation: "compact-workspace",
      density: "dense",
      achievementStyle: "milestones",
      focus: "exams",
      motion: "minimal",
      brandMarkPresence: "subtle",
      swatches: [
        "var(--color-brand)",
        "var(--color-accent)",
        "var(--color-accent-soft)",
        "var(--color-brand-soft)",
      ],
      leaderboard: "none",
    },
  },
};
