import type { Grade, LearningThemeId } from "@/types";

/** Navigation model used by a theme's dashboard shell. */
export type ThemeNavigation =
  "picture-grid" | "mission-map" | "sidebar-dashboard" | "compact-workspace";

/** How much information and whitespace a layout uses. */
export type ThemeDensity = "roomy" | "balanced" | "dense";

/** How progress and achievement are presented. */
export type ThemeAchievementStyle = "stars" | "badges" | "levels" | "milestones";

/** Primary visual emphasis of the theme. */
export type ThemeFocus = "comfort" | "adventure" | "mastery" | "exams";

/** Motion personality, always gated by `prefers-reduced-motion`. */
export type ThemeMotion = "gentle" | "playful" | "snappy" | "minimal";

export interface ThemePresentation {
  /** CSS class that remaps semantic tokens for this theme. */
  readonly paletteClass: string;
  readonly navigation: ThemeNavigation;
  readonly density: ThemeDensity;
  readonly achievementStyle: ThemeAchievementStyle;
  readonly focus: ThemeFocus;
  readonly motion: ThemeMotion;
  /** How prominent the mascot is inside the dashboard preview. */
  readonly mascotPresence: "prominent" | "friendly" | "accent" | "subtle";
  /** Landing-page swatch preview (provisional palette). */
  readonly swatches: readonly [string, string, string, string];
  /** Whether this theme may show any ranking, even synthetic. */
  readonly leaderboard: "none" | "private" | "optional";
}

/**
 * Presentation metadata for an age-adaptive experience.
 *
 * Themes are configuration, not forks: the same routes, services and data
 * drive all four interfaces. Adding a theme means extending this object and the
 * grade mapping, not duplicating the application.
 */
export interface LearningThemeDefinition {
  readonly id: LearningThemeId;
  readonly name: string;
  /** Inclusive grade range. */
  readonly gradeRange: readonly [Grade, Grade];
  readonly summary: string;
  readonly designPrinciples: readonly string[];
  readonly presentation: ThemePresentation;
}
