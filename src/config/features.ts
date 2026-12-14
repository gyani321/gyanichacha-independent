export type FeatureStatus = "available" | "inDevelopment" | "planned";

export type FeatureIcon =
  | "video"
  | "globe"
  | "layers"
  | "dashboard"
  | "quiz"
  | "chart"
  | "badge"
  | "coins"
  | "sparkles"
  | "parents";

export interface PlatformFeature {
  readonly id: string;
  readonly icon: FeatureIcon;
  readonly status: FeatureStatus;
}

/**
 * Honest feature status for the public feature grid.
 *
 * "Available" only describes the frontend capabilities that can actually be
 * exercised in this preview. No lesson content, assessment engine or reward
 * system exists yet. Accounts, onboarding, dashboards and parent flows are
 * implemented in the emulator development build (see `docs/PROGRESS.md`) but
 * are not publicly launched, so the dashboard stays "inDevelopment" here.
 */
export const PLATFORM_FEATURES: readonly PlatformFeature[] = [
  { id: "video", icon: "video", status: "planned" },
  { id: "multilingual", icon: "globe", status: "available" },
  { id: "adaptive", icon: "layers", status: "available" },
  { id: "dashboard", icon: "dashboard", status: "inDevelopment" },
  { id: "assessments", icon: "quiz", status: "planned" },
  { id: "progress", icon: "chart", status: "planned" },
  { id: "achievements", icon: "badge", status: "planned" },
  { id: "rewards", icon: "coins", status: "planned" },
  { id: "ai", icon: "sparkles", status: "planned" },
  { id: "parents", icon: "parents", status: "planned" },
];

export const FEATURE_STATUS_LABEL_KEY: Record<
  FeatureStatus,
  "available" | "inDevelopment" | "planned"
> = {
  available: "available",
  inDevelopment: "inDevelopment",
  planned: "planned",
};
