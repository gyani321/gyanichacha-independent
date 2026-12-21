import type { IconName } from "@/components/ui/icons";

/**
 * Admin navigation model (Phase 5J.4 regroup). Three task-oriented groups:
 * WORKSPACE (daily work), MANAGEMENT (people + quality gates), TOOLS.
 * Visibility derives from the server permission matrix (`getAdminContext`);
 * presentation only — every destination enforces authorization server-side.
 * Legacy routes (/admin/boards, /videos, /notes, /questions,
 * /question-sets, /review, /publishing, /users, /classes, …) remain
 * functional for compatibility; the sidebar only links the unified homes.
 * Educational Boards stays reachable from the Curriculum page header.
 */
export interface AdminNavItem {
  readonly key: string;
  readonly href: string;
  readonly icon: IconName;
  readonly requiredPermission?: string;
}

export interface AdminNavGroup {
  readonly key: string;
  readonly items: readonly AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    key: "workspace",
    items: [
      { key: "overview", href: "/admin", icon: "dashboard", requiredPermission: "admin.overview" },
      {
        key: "curriculum",
        href: "/admin/curriculum-explorer",
        icon: "notebook",
        requiredPermission: "content.read",
      },
      {
        key: "contentStudio",
        href: "/admin/content-studio",
        icon: "sparkles",
        requiredPermission: "content.read",
      },
      {
        key: "questionBank",
        href: "/admin/question-bank",
        icon: "quiz",
        requiredPermission: "content.read",
      },
      {
        key: "assessments",
        href: "/admin/assessments",
        icon: "check",
        requiredPermission: "content.read",
      },
    ],
  },
  {
    key: "management",
    items: [
      {
        key: "contributors",
        href: "/admin/contributors",
        icon: "badge",
        requiredPermission: "admin.bootstrap",
      },
      {
        key: "reviewPublish",
        href: "/admin/review-publish",
        icon: "check",
        requiredPermission: "content.read",
      },
      {
        key: "usersAccess",
        href: "/admin/users-access",
        icon: "parents",
        requiredPermission: "users.read",
      },
    ],
  },
  {
    key: "tools",
    items: [
      {
        key: "importExport",
        href: "/admin/import",
        icon: "layers",
        requiredPermission: "content.write",
      },
      {
        key: "reporting",
        href: "/admin/reporting",
        icon: "chart",
        requiredPermission: "admin.bootstrap",
      },
      {
        key: "tutor",
        href: "/admin/tutor",
        icon: "notebook",
        requiredPermission: "admin.bootstrap",
      },
      {
        key: "membership",
        href: "/admin/membership",
        icon: "star",
        requiredPermission: "admin.bootstrap",
      },
      {
        key: "auditLogs",
        href: "/admin/audit-logs",
        icon: "clock",
        requiredPermission: "audit.read",
      },
      {
        key: "settings",
        href: "/admin/settings",
        icon: "settings",
        requiredPermission: "admin.access",
      },
    ],
  },
];

export function visibleAdminNavGroups(permissions: readonly string[]): readonly AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    key: group.key,
    items: group.items.filter(
      (item) => !item.requiredPermission || permissions.includes(item.requiredPermission),
    ),
  })).filter((group) => group.items.length > 0);
}

/** Flat helper kept for tests/legacy callers. */
export function visibleAdminNavItems(permissions: readonly string[]): readonly AdminNavItem[] {
  return visibleAdminNavGroups(permissions).flatMap((group) => group.items);
}
