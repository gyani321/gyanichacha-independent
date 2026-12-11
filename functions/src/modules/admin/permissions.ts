/**
 * Administrative permission model (Phase 5A). Pure logic, unit-testable.
 *
 * Roles extend the existing identifiers (`admin`, `reviewer`) rather than
 * replacing them: `super-admin` is the bootstrap-only full-access role,
 * `admin` keeps day-to-day administration, `editor` prepares content, and
 * `reviewer` approves content. Privileges are granted only by trusted
 * server operations (bootstrap script / Admin SDK) — never by clients.
 */

export const ADMIN_PERMISSIONS = [
  "admin.access",
  "admin.overview",
  "users.read",
  "audit.read",
  "content.read",
  "content.write",
  "content.review",
  "admin.bootstrap",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Readonly<Record<string, readonly AdminPermission[]>> = {
  "super-admin": [...ADMIN_PERMISSIONS],
  admin: ["admin.access", "admin.overview", "users.read", "audit.read", "content.read"],
  editor: ["admin.access", "content.read", "content.write"],
  reviewer: ["admin.access", "content.read", "content.review"],
};

export function permissionsForRole(role: string | null | undefined): readonly AdminPermission[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(
  role: string | null | undefined,
  permission: AdminPermission,
): boolean {
  return permissionsForRole(role).includes(permission);
}

export function isAdminRole(role: string | null | undefined): boolean {
  return permissionsForRole(role).includes("admin.access");
}
