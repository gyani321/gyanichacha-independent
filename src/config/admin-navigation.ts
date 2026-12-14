import type { IconName } from "@/components/ui/icons";

/**
 * Admin navigation model (Phase 5C–5I groups). Visibility derives from the
 * server permission matrix (`getAdminContext`); presentation only — every
 * destination enforces authorization server-side. All listed modules are
 * implemented; nothing non-functional is shown.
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
    key: "overview",
    items: [
      { key: "overview", href: "/admin", icon: "dashboard", requiredPermission: "admin.overview" },
    ],
  },
  {
    // Phase 5J.2: academic management collapses to Boards + the unified
    // Curriculum Explorer. Legacy routes (/admin/classes, /streams,
    // /subjects, /curriculum, /chapters, /topics) stay functional for
    // compatibility and deep links; they are simply no longer navigated to.
    key: "academic",
    items: [
      { key: "boards", href: "/admin/boards", icon: "globe", requiredPermission: "content.read" },
      {
        key: "curriculumExplorer",
        href: "/admin/curriculum-explorer",
        icon: "notebook",
        requiredPermission: "content.read",
      },
    ],
  },
  {
    key: "content",
    items: [
      { key: "videos", href: "/admin/videos", icon: "video", requiredPermission: "content.read" },
      { key: "notes", href: "/admin/notes", icon: "notebook", requiredPermission: "content.read" },
      {
        key: "questions",
        href: "/admin/questions",
        icon: "quiz",
        requiredPermission: "content.read",
      },
      {
        key: "questionSets",
        href: "/admin/question-sets",
        icon: "check",
        requiredPermission: "content.read",
      },
    ],
  },
  {
    key: "workflow",
    items: [
      { key: "review", href: "/admin/review", icon: "check", requiredPermission: "content.review" },
      {
        key: "publishing",
        href: "/admin/publishing",
        icon: "sparkles",
        requiredPermission: "content.publish",
      },
      { key: "import", href: "/admin/import", icon: "layers", requiredPermission: "content.write" },
    ],
  },
  {
    key: "users",
    items: [
      { key: "users", href: "/admin/users", icon: "parents", requiredPermission: "users.read" },
      {
        key: "contributors",
        href: "/admin/contributors",
        icon: "badge",
        requiredPermission: "admin.bootstrap",
      },
      {
        key: "auditLogs",
        href: "/admin/audit-logs",
        icon: "clock",
        requiredPermission: "audit.read",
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
