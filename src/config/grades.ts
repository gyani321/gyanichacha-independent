import { GRADE_IDS, type Grade } from "@/types";

export interface GradeDefinition {
  readonly id: Grade;
  readonly label: string;
  readonly shortLabel: string;
}

/** Class definitions used by selectors, onboarding and curriculum metadata. */
export const GRADE_DEFINITIONS: readonly GradeDefinition[] = GRADE_IDS.map((id) => ({
  id,
  label: `Class ${id}`,
  shortLabel: `${id}`,
}));

export function getGradeDefinition(grade: Grade): GradeDefinition {
  const definition = GRADE_DEFINITIONS.find((item) => item.id === grade);

  if (!definition) {
    throw new RangeError(`No definition found for grade ${grade}.`);
  }

  return definition;
}
