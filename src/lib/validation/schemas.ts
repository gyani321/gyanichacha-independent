import { z } from "zod";
import { BOARD_IDS, GRADE_IDS, LANGUAGE_CODES, USER_ROLES, type Grade } from "@/types/domain";
import {
  CONTENT_VISIBILITIES,
  DIFFICULTIES,
  PUBLICATION_STATUSES,
  QUESTION_TYPES,
} from "@/types/curriculum";
import { ACCOUNT_STATUSES, CONSENT_STATUSES } from "@/types/user";

/**
 * Runtime schemas for documents read from Firebase.
 *
 * Zod validates and strips unknown fields. Domain services then map Firestore
 * timestamps into `Date` values. These schemas are intentionally strict about
 * required core fields: corrupt or partially migrated documents fail loudly
 * instead of silently rendering.
 */

export const gradeSchema = z
  .number()
  .int()
  .min(1)
  .max(12)
  .refine((value): value is Grade => (GRADE_IDS as readonly number[]).includes(value), {
    message: "Grade must be an integer from 1 to 12.",
  });

export const languageCodeSchema = z.enum(LANGUAGE_CODES);
export const boardIdSchema = z.enum(BOARD_IDS);
export const userRoleSchema = z.enum(USER_ROLES);

export const localizedTextSchema = z.object({
  en: z.string().min(1),
  hi: z.string().min(1).optional(),
  mr: z.string().min(1).optional(),
  gu: z.string().min(1).optional(),
});

export const publicationStatusSchema = z.enum(PUBLICATION_STATUSES);
export const contentVisibilitySchema = z.enum(CONTENT_VISIBILITIES);
export const difficultySchema = z.enum(DIFFICULTIES);
export const questionTypeSchema = z.enum(QUESTION_TYPES);

export const boardDocumentSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  isEnabled: z.boolean(),
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
});

export const curriculumSchema = z.object({
  boardId: boardIdSchema,
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, "Expected an academic year such as 2026-2027."),
  grade: gradeSchema,
  version: z.string().min(1),
  title: localizedTextSchema,
  description: localizedTextSchema,
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
  subjectIds: z.array(z.string().min(1)).default([]),
});

export const subjectSchema = z.object({
  boardId: boardIdSchema,
  name: localizedTextSchema,
  slug: z.string().min(1),
  order: z.number().int().nonnegative(),
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
});

export const chapterSchema = z.object({
  curriculumId: z.string().min(1),
  boardId: boardIdSchema,
  grade: gradeSchema,
  subjectId: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: localizedTextSchema,
  description: localizedTextSchema,
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
  estimatedMinutes: z.number().int().positive(),
});

export const topicSchema = z.object({
  curriculumId: z.string().min(1),
  chapterId: z.string().min(1),
  boardId: boardIdSchema,
  grade: gradeSchema,
  subjectId: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: localizedTextSchema,
  description: localizedTextSchema,
  conceptIds: z.array(z.string().min(1)).default([]),
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
  estimatedMinutes: z.number().int().positive(),
  difficulty: difficultySchema,
  curriculumVersion: z.string().min(1),
});

export const conceptSchema = z.object({
  subjectId: z.string().min(1),
  title: localizedTextSchema,
  description: localizedTextSchema,
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
});

export const questionOptionSchema = z.object({
  id: z.string().min(1),
  text: localizedTextSchema,
});

export const questionSchema = z.object({
  topicId: z.string().min(1),
  type: questionTypeSchema,
  prompt: localizedTextSchema,
  options: z.array(questionOptionSchema).default([]),
  difficulty: difficultySchema,
  status: publicationStatusSchema,
  visibility: contentVisibilitySchema,
});

export const userDocumentSchema = z.object({
  uid: z.string().min(1),
  role: userRoleSchema,
  accountStatus: z.enum(ACCOUNT_STATUSES),
  displayName: z.string().min(1),
  email: z.email().optional(),
  photoURL: z.url().optional(),
  interfaceLanguage: languageCodeSchema,
  contentLanguage: languageCodeSchema,
});

export const studentProfileSchema = z.object({
  uid: z.string().min(1),
  boardId: boardIdSchema,
  grade: gradeSchema,
  academicYear: z.string().regex(/^\d{4}-\d{4}$/),
  interfaceLanguage: languageCodeSchema,
  contentLanguage: languageCodeSchema,
  xpTotal: z.number().int().nonnegative(),
  coinBalance: z.number().int().nonnegative(),
  level: z.number().int().positive(),
  streakDays: z.number().int().nonnegative(),
  displayName: z.string().min(1).optional(),
  avatarUrl: z.url().optional(),
  assignedTeacherIds: z.array(z.string().min(1)).default([]),
});

export const parentLinkSchema = z.object({
  parentUid: z.string().min(1),
  studentUid: z.string().min(1),
  status: z.enum(["invited", "active", "revoked"]),
  consentId: z.string().min(1).optional(),
});

export const consentRecordSchema = z.object({
  subjectUid: z.string().min(1),
  guardianUid: z.string().min(1),
  consentType: z.enum(["platform_use", "ai_processing", "payment"]),
  status: z.enum(CONSENT_STATUSES),
  version: z.string().min(1),
  policyVersion: z.string().min(1),
});

export const entitlementSchema = z.object({
  status: z.enum(["active", "expired", "revoked"]),
  source: z.enum(["subscription", "reward", "trial", "admin_grant"]),
  sourceId: z.string().min(1).optional(),
  features: z.array(z.string().min(1)).default([]),
});

export type CurriculumDocumentInput = z.infer<typeof curriculumSchema>;
export type ChapterDocumentInput = z.infer<typeof chapterSchema>;
export type TopicDocumentInput = z.infer<typeof topicSchema>;
export type UserDocumentInput = z.infer<typeof userDocumentSchema>;
export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
