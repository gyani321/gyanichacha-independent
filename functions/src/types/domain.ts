export const USER_ROLES = [
  "student",
  "parent",
  "teacher",
  "reviewer",
  "admin",
  "super-admin",
  "editor",
  "contributor",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export interface AuthenticatedCaller {
  readonly uid: string;
  readonly role: UserRole | null;
  readonly emailVerified: boolean;
  readonly authTime: number | null;
}
