import type { Grade, LearningThemeId } from "@/types";

/**
 * Presentation metadata for an age-adaptive experience.
 *
 * This is intentionally limited to product-level configuration in the
 * foundation phase. Concrete component variants, illustrations and animation
 * settings will be introduced with the design-system phase.
 */
export interface LearningThemeDefinition {
  readonly id: LearningThemeId;
  readonly name: string;
  /** Inclusive grade range. */
  readonly gradeRange: readonly [Grade, Grade];
  readonly summary: string;
  readonly designPrinciples: readonly string[];
}
