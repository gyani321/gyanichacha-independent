/** Types for localized content that next-intl returns as raw arrays. */
export interface StepCopy {
  readonly title: string;
  readonly body: string;
}

export interface FaqCopy {
  readonly question: string;
  readonly answer: string;
}

export interface ParentItemCopy {
  readonly title: string;
  readonly body: string;
}

export interface StatusItemCopy {
  readonly label: string;
  readonly value: string;
}

export interface TimetableRow {
  readonly time: string;
  readonly subject: string;
  readonly focus: string;
}

export const SUBJECT_NAME_KEYS = [
  "mathematics",
  "science",
  "english",
  "hindi",
  "evs",
  "socialScience",
  "computer",
  "art",
] as const;

export type SubjectNameKey = (typeof SUBJECT_NAME_KEYS)[number];
