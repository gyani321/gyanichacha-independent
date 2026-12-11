import type { BoardId, Grade, LanguageCode, UserRole } from "./domain";
import type { FirestoreDate } from "./firebase";
import type { LocalizedText } from "./curriculum";

export const ACCOUNT_STATUSES = ["active", "suspended", "deletion_pending", "deleted"] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const CONSENT_STATUSES = ["pending", "granted", "withdrawn", "expired"] as const;

export type ConsentStatus = (typeof CONSENT_STATUSES)[number];

export interface UserDocument {
  readonly uid: string;
  readonly role: UserRole;
  readonly accountStatus: AccountStatus;
  readonly displayName: string;
  readonly email?: string;
  readonly photoURL?: string;
  readonly interfaceLanguage: LanguageCode;
  readonly contentLanguage: LanguageCode;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface StudentProfile {
  readonly uid: string;
  readonly boardId: BoardId;
  readonly grade: Grade;
  readonly academicYear: string;
  readonly interfaceLanguage: LanguageCode;
  readonly contentLanguage: LanguageCode;
  readonly xpTotal: number;
  readonly coinBalance: number;
  readonly level: number;
  readonly streakDays: number;
  readonly displayName?: string;
  readonly avatarUrl?: string;
  readonly assignedTeacherIds: readonly string[];
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface ParentLink {
  readonly id: string;
  readonly parentUid: string;
  readonly studentUid: string;
  readonly status: "invited" | "active" | "revoked";
  readonly consentId?: string;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface ConsentRecord {
  readonly id: string;
  readonly subjectUid: string;
  readonly guardianUid: string;
  readonly consentType: "platform_use" | "ai_processing" | "payment";
  readonly status: ConsentStatus;
  readonly version: string;
  readonly policyVersion: string;
  readonly grantedAt: FirestoreDate;
  readonly withdrawnAt: FirestoreDate;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface Entitlement {
  readonly uid: string;
  readonly status: "active" | "expired" | "revoked";
  readonly source: "subscription" | "reward" | "trial" | "admin_grant";
  readonly sourceId?: string;
  readonly features: readonly string[];
  readonly startsAt: FirestoreDate;
  readonly expiresAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface ParentLinkInvite {
  readonly studentUid: string;
  readonly parentUid: string;
  readonly expiresAt: FirestoreDate;
}

export interface NotificationDocument {
  readonly id: string;
  readonly uid: string;
  readonly title: LocalizedText;
  readonly body: LocalizedText;
  readonly readAt: FirestoreDate;
  readonly createdAt: FirestoreDate;
  readonly updatedAt: FirestoreDate;
}

export interface AuditLogEntry {
  readonly id: string;
  readonly actorUid: string;
  readonly action: string;
  readonly targetType: string;
  readonly targetId: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
  readonly createdAt: FirestoreDate;
}
