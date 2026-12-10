import type { BoardId, Grade, LanguageCode } from "@/types";

export interface MvpSubject {
  readonly id: string;
  readonly name: string;
}

export interface MvpScope {
  readonly boardId: BoardId;
  readonly grades: readonly Grade[];
  readonly subjects: readonly MvpSubject[];
  readonly interfaceLanguages: readonly LanguageCode[];
  readonly contentLanguages: readonly LanguageCode[];
}

/**
 * First public release scope. These are configuration limits, not hardcoded
 * application assumptions, so additional boards, classes and languages can be
 * enabled in later phases without restructuring the codebase.
 */
export const MVP_GRADES: readonly Grade[] = [6, 7, 8];

export const MVP_SUBJECTS: readonly MvpSubject[] = [
  { id: "mathematics", name: "Mathematics" },
  { id: "science", name: "Science" },
];

export const MVP_SCOPE: MvpScope = {
  boardId: "cbse",
  grades: MVP_GRADES,
  subjects: MVP_SUBJECTS,
  interfaceLanguages: ["en", "hi"],
  contentLanguages: ["en", "hi"],
};

export function isMvpGrade(grade: Grade): boolean {
  return MVP_GRADES.includes(grade);
}
