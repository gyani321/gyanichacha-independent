import { describe, expect, test } from "vitest";
import {
  adminLandingPath,
  canAccessAdminPath,
  isStaffRole,
  permissionsForRoleLocal,
  resolveHome,
  sanitizeReturnPath,
  type ResolveHomeInput,
} from "@/lib/auth/resolve-home";
import { visibleAdminNavItems } from "@/config/admin-navigation";
import { permissionsForRole } from "../../functions/src/modules/admin/permissions";

function input(overrides: Partial<ResolveHomeInput>): ResolveHomeInput {
  return {
    authStatus: "authenticated",
    account: {
      provisioned: true,
      role: "student",
      accountKind: "adult-learner",
      accountStatus: "active",
    },
    ...overrides,
  };
}

describe("resolveHome destination matrix", () => {
  test("unauthenticated visitor goes to login; admin intent goes to admin login", () => {
    expect(resolveHome({ authStatus: "unauthenticated", account: null })).toEqual({
      type: "redirect",
      path: "/login",
      reason: "unauthenticated",
    });
    expect(
      resolveHome({ authStatus: "unauthenticated", account: null, intendedPath: "/admin/users" }),
    ).toMatchObject({ path: "/admin/login", reason: "admin-login" });
  });

  test("auth error is an error decision, never a login redirect (loop prevention)", () => {
    expect(resolveHome({ authStatus: "auth-error", account: null })).toEqual({
      type: "error",
      reason: "auth-error",
    });
  });

  test("unverified user goes to email verification", () => {
    expect(resolveHome(input({ authStatus: "verification-required" }))).toMatchObject({
      path: "/verify-email",
    });
  });

  test("backend-unavailable account is an error, distinct from unprovisioned", () => {
    expect(resolveHome(input({ account: null }))).toEqual({
      type: "error",
      reason: "account-unavailable",
    });
    expect(resolveHome(input({ account: { provisioned: false } }))).toMatchObject({
      path: "/account",
      reason: "unprovisioned",
    });
  });

  test("suspended/blocked provisioned account lands on account page with blocked reason", () => {
    expect(
      resolveHome(
        input({
          account: { provisioned: true, role: "student", accountStatus: "suspended" },
        }),
      ),
    ).toMatchObject({ path: "/account", reason: "blocked-account" });
  });

  test("student: incomplete onboarding → /onboarding, complete → /dashboard, unknown → /account", () => {
    expect(resolveHome(input({ onboardingComplete: false }))).toMatchObject({
      path: "/onboarding",
      reason: "onboarding-incomplete",
    });
    expect(resolveHome(input({ onboardingComplete: true }))).toMatchObject({
      path: "/dashboard",
      reason: "onboarding-complete",
    });
    expect(resolveHome(input({}))).toMatchObject({ path: "/account" });
  });

  test("parent goes to parent dashboard regardless of onboarding flag", () => {
    expect(
      resolveHome(
        input({
          account: {
            provisioned: true,
            role: "parent",
            accountKind: "parent",
            accountStatus: "active",
          },
          onboardingComplete: true,
        }),
      ),
    ).toMatchObject({ path: "/parent", reason: "parent" });
  });

  test("staff landings: super-admin/admin → overview, editor/reviewer → curriculum explorer", () => {
    for (const role of ["super-admin", "admin"] as const) {
      expect(
        resolveHome(input({ account: { provisioned: true, role, accountStatus: "active" } })),
      ).toMatchObject({ path: "/admin", reason: "staff-overview" });
    }
    for (const role of ["editor", "reviewer"] as const) {
      expect(
        resolveHome(input({ account: { provisioned: true, role, accountStatus: "active" } })),
      ).toMatchObject({ path: "/admin/curriculum-explorer", reason: "staff-content" });
    }
  });

  test("adminLandingPath follows server permissions when provided", () => {
    expect(adminLandingPath("editor", ["admin.access", "content.read"])).toBe(
      "/admin/curriculum-explorer",
    );
    expect(adminLandingPath("custom", ["admin.overview"])).toBe("/admin");
    expect(adminLandingPath("custom", [])).toBe("/admin");
  });

  test("validated intended destinations are honoured only when authorized", () => {
    // Student complete may return to dashboard/profile/account.
    expect(
      resolveHome(input({ onboardingComplete: true, intendedPath: "/profile" })),
    ).toMatchObject({ path: "/profile", reason: "intended" });
    // Student incomplete aimed at dashboard is sent to onboarding (no loop).
    expect(
      resolveHome(input({ onboardingComplete: false, intendedPath: "/dashboard" })),
    ).toMatchObject({ path: "/onboarding" });
    // Editor aimed at users is sent to their content landing.
    expect(
      resolveHome(
        input({
          account: { provisioned: true, role: "editor", accountStatus: "active" },
          intendedPath: "/admin/users",
        }),
      ),
    ).toMatchObject({ path: "/admin/curriculum-explorer" });
    // Super-admin aimed at audit logs keeps the destination.
    expect(
      resolveHome(
        input({
          account: { provisioned: true, role: "super-admin", accountStatus: "active" },
          intendedPath: "/admin/audit-logs",
        }),
      ),
    ).toMatchObject({ path: "/admin/audit-logs", reason: "intended" });
  });
});

describe("sanitizeReturnPath (open-redirect prevention)", () => {
  test("accepts internal protected paths and strips locale prefixes", () => {
    expect(sanitizeReturnPath("/admin/users")).toBe("/admin/users");
    expect(sanitizeReturnPath("/hi/dashboard")).toBe("/dashboard");
    expect(sanitizeReturnPath("/en/parent")).toBe("/parent");
    expect(sanitizeReturnPath("/dashboard?learnerId=abc")).toBe("/dashboard");
  });

  test("rejects external, protocol-relative, backslash and non-app paths", () => {
    for (const bad of [
      "https://evil.example/phish",
      "//evil.example/phish",
      "/\\evil.example",
      "javascript:alert(1)",
      "/preview/class/6",
      "dashboard",
      "",
      null,
      undefined,
    ]) {
      expect(sanitizeReturnPath(bad as string | null)).toBeNull();
    }
  });
});

describe("admin path permissions", () => {
  test("canAccessAdminPath maps segments to required permissions", () => {
    const editor = permissionsForRoleLocal("editor");
    expect(canAccessAdminPath(editor, "/admin/boards")).toBe(true);
    // Phase 5J.2: explorer rides the generic content.read admin rule.
    expect(canAccessAdminPath(editor, "/admin/curriculum-explorer")).toBe(true);
    // Contributor holds content.read (path-level), but the AdminShell gate
    // (admin.access via getAdminContext) still blocks explorer entry — the
    // helper alone never grants shell access.
    expect(canAccessAdminPath(permissionsForRoleLocal("contributor"), "/admin/curriculum-explorer")).toBe(true);
    expect(canAccessAdminPath(editor, "/admin")).toBe(false);
    expect(canAccessAdminPath(editor, "/admin/users")).toBe(false);
    expect(canAccessAdminPath(editor, "/admin/audit-logs")).toBe(false);
    expect(canAccessAdminPath(editor, "/admin/login")).toBe(false);
    const superAdmin = permissionsForRoleLocal("super-admin");
    expect(canAccessAdminPath(superAdmin, "/admin/users")).toBe(true);
    expect(canAccessAdminPath(superAdmin, "/admin")).toBe(true);
  });

  test("local permission mirror matches the server matrix exactly", () => {
    for (const role of ["super-admin", "admin", "editor", "reviewer", "contributor", "student", null]) {
      expect([...permissionsForRoleLocal(role)].sort()).toEqual(
        [...permissionsForRole(role)].sort(),
      );
    }
  });

  test("isStaffRole recognizes only staff roles", () => {
    expect(isStaffRole("editor")).toBe(true);
    expect(isStaffRole("student")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
    expect(isStaffRole(undefined)).toBe(false);
  });
});

describe("permission-aware admin navigation", () => {
  test("editor/reviewer never see overview, users or audit items", () => {
    for (const role of ["editor", "reviewer"] as const) {
      const keys = visibleAdminNavItems(permissionsForRoleLocal(role)).map((i) => i.key);
      expect(keys).not.toContain("overview");
      expect(keys).not.toContain("usersAccess");
      expect(keys).not.toContain("auditLogs");
      expect(keys).toContain("curriculum");
      expect(keys).toContain("contentStudio");
    }
  });

  test("admin (role) sees overview/users/audit and read-only curriculum items", () => {
    const keys = visibleAdminNavItems(permissionsForRoleLocal("admin")).map((i) => i.key);
    expect(keys).toContain("overview");
    expect(keys).toContain("usersAccess");
    expect(keys).toContain("auditLogs");
    expect(keys).toContain("curriculum");
  });

  test("no permissions → no admin items are visible", () => {
    expect(visibleAdminNavItems([])).toHaveLength(0);
  });

  test("contributor management stays super-admin only; import is editor-visible", () => {
    const superKeys = visibleAdminNavItems(permissionsForRoleLocal("super-admin")).map(
      (i) => i.key,
    );
    const editorKeys = visibleAdminNavItems(permissionsForRoleLocal("editor")).map((i) => i.key);
    expect(superKeys).toContain("reviewPublish");
    expect(superKeys).toContain("contributors");
    expect(editorKeys).toContain("importExport");
    expect(editorKeys).not.toContain("contributors");
    expect(editorKeys).not.toContain("usersAccess");
  });

  test("contributor role resolves to the contributor studio", () => {
    expect(
      resolveHome(
        input({
          account: {
            provisioned: true,
            role: "contributor",
            accountKind: "contributor",
            accountStatus: "active",
          },
        }),
      ),
    ).toMatchObject({ path: "/contributor", reason: "contributor" });
  });
});
