import type { BoardId, Grade } from "./domain";
import type { FirestoreDate } from "./firebase";

/** Localized strings. English is required; other configured languages are optional. */
export type LocalizedText = {
  readonly en: string;
  readonly hi?: string;
  readonly mr?: string;
  readonly gu?: string;
};

export const PUBLICATION_STATUSES = [
  "draft",
  "in_review",
  "approved",
  "published",
  "archived",
] as const;

export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const CONTENT_VISIBILITIES = ["public", "authenticated", "premium", "private"] as const;

export type ContentVisibility = (typeof CONTENT_VISIBILITIES)[number];

export const DIFFICULTIES = ["foundation", "intermediate", "advanced"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

export const QUESTION_TYPES = [
  "single_choice",
  "multiple_choice",
  "numeric",
  "short_answer",
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface BoardDocument {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly isEnabled: boolean;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Curriculum {
  readonly id: string;
  readonly boardId: BoardId;
  readonly academicYear: string;
  readonly grade: Grade;
  readonly version: string;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly subjectIds: readonly string[];
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Subject {
  readonly id: string;
  readonly boardId: BoardId;
  readonly name: LocalizedText;
  readonly slug: string;
  readonly order: number;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Chapter {
  readonly id: string;
  readonly curriculumId: string;
  readonly boardId: BoardId;
  readonly grade: Grade;
  readonly subjectId: string;
  readonly order: number;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly estimatedMinutes: number;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Topic {
  readonly id: string;
  readonly curriculumId: string;
  readonly chapterId: string;
  readonly boardId: BoardId;
  readonly grade: Grade;
  readonly subjectId: string;
  readonly order: number;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly conceptIds: readonly string[];
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly estimatedMinutes: number;
  readonly difficulty: Difficulty;
  readonly curriculumVersion: string;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Concept {
  readonly id: string;
  readonly subjectId: string;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface ContentAsset {
  readonly id: string;
  readonly topicId: string;
  readonly kind: "video" | "note" | "diagram" | "worksheet";
  readonly title: LocalizedText;
  readonly storagePath: string;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface QuestionOption {
  readonly id: string;
  readonly text: LocalizedText;
}

export interface Question {
  readonly id: string;
  readonly topicId: string;
  readonly type: QuestionType;
  readonly prompt: LocalizedText;
  readonly options: readonly QuestionOption[];
  readonly difficulty: Difficulty;
  readonly status: PublicationStatus;
  readonly visibility: ContentVisibility;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

/**
 * Private answer-key document. Never returned by client-facing services.
 */
export interface QuestionKey {
  readonly questionId: string;
  readonly correctOptionIds: readonly string[];
  readonly numericAnswer?: number;
  readonly tolerance?: number;
  readonly explanation?: LocalizedText;
  readonly updatedAt: FirestoreDate;
}
