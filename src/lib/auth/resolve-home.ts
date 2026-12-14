/**
 * Centralized account-destination resolver (Phase 5B.1C).
 *
 * Pure, strongly typed logic shared by login, the account page and guards.
 * Inputs must come from authoritative server state (Firebase Auth profile +
 * `getMyAccount`/`getAdminContext`/`getOnboardingState` callables) — never
 * from email addresses, URL parameters or browser storage. This module only
 * decides *navigation*; every destination still enforces its own server-side
 * authorization. Frontend routing is not authorization.
 */

export type HomeAuthStatus =
  "authenticated" | "verification-required" | "unauthenticated" | "auth-error";

export interface HomeAccountState {
  /** Authoritative stored role (`users/{uid}.role`), or null when unknown. */
  readonly role?: string | null;
  readonly accountKind?: string | null;
  readonly accountStatus?: string | null;
  /** False means the account record exists but is not provisioned yet. */
  readonly provisioned: boolean;
  /** Server reason, e.g. "awaiting-backend-provisioning" (Spark staging gate). */
  readonly reason?: string | null;
}

/** Explicit account access states (Phase 5J), incl. Spark-without-Functions. */
export type AccountAccessState =
  | "signed-out"
  | "email-unverified"
  | "authenticated-verified"
  | "awaiting-trusted-backend-provisioning"
  | "account-unavailable"
  | "unauthorized"
  | "feature-requires-blaze"
  | "network-error";

export function accountAccessState(input: {
  authStatus: HomeAuthStatus;
  backendAvailable?: boolean;
  account: HomeAccountState | null;
}): AccountAccessState {
  if (input.authStatus === "unauthenticated") return "signed-out";
  if (input.authStatus === "auth-error") return "network-error";
  if (input.authStatus === "verification-required") return "email-unverified";
  if (input.backendAvailable === false) return "awaiting-trusted-backend-provisioning";
  if (!input.account) return "account-unavailable";
  if (input.account.reason === "awaiting-backend-provisioning") {
    return "awaiting-trusted-backend-provisioning";
  }
  if (input.account.provisioned && input.account.accountStatus && input.account.accountStatus !== "active") {
    return "unauthorized";
  }
  return "authenticated-verified";
}

export interface ResolveHomeInput {
  readonly authStatus: HomeAuthStatus;
  /**
   * False when no trusted backend is reachable for this mode (cloud Spark:
   * Functions require Blaze). Authenticated+verified users then wait at the
   * restricted account hub instead of entering broken provisioning flows.
   * Defaults to true so emulator behaviour is unchanged.
   */
  readonly backendAvailable?: boolean;
  /**
   * Authoritative account state, or null when it could not be loaded
   * (backend unavailable) — deliberately distinct from "not provisioned".
   */
  readonly account: HomeAccountState | null;
  /** Server permissions for staff roles; omit to fall back to role defaults. */
  readonly permissions?: readonly string[];
  /** Student onboarding completion from `getOnboardingState`; omit if unknown. */
  readonly onboardingComplete?: boolean;
  /** Optional validated internal return destination (already sanitized). */
  readonly intendedPath?: string | null;
}

export type HomeReason =
  | "unauthenticated"
  | "admin-login"
  | "auth-error"
  | "account-unavailable"
  | "verification-required"
  | "blocked-account"
  | "awaiting-backend-provisioning"
  | "unprovisioned"
  | "onboarding-incomplete"
  | "onboarding-complete"
  | "parent"
  | "contributor"
  | "staff-overview"
  | "staff-content"
  | "intended";

export type HomeDecision =
  | { readonly type: "redirect"; readonly path: string; readonly reason: HomeReason }
  | { readonly type: "error"; readonly reason: "auth-error" | "account-unavailable" };

export const STAFF_ROLES = ["super-admin", "admin", "editor", "reviewer"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(role: string | null | undefined): role is StaffRole {
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

/** First workspace a staff role may land on, given its server permissions. */
export function adminLandingPath(
  role: string | null | undefined,
  permissions?: readonly string[],
): string {
  const perms = permissions ?? permissionsForRoleLocal(role);
  if (perms.includes("admin.overview")) return "/admin";
  if (perms.includes("content.read")) return "/admin/curriculum-explorer";
  return "/admin";
}

/**
 * Local mirror of the server permission matrix (functions
 * `modules/admin/permissions.ts`). Only used to pick a landing page when the
 * authoritative `getAdminContext` permissions are unavailable; the server
 * still enforces every permission. A unit test asserts parity with the
 * server matrix.
 */
export function permissionsForRoleLocal(role: string | null | undefined): readonly string[] {
  switch (role) {
    case "super-admin":
      return [
        "admin.access",
        "admin.overview",
        "users.read",
        "audit.read",
        "content.read",
        "content.write",
        "content.review",
        "admin.bootstrap",
        "content.publish",
      ];
    case "admin":
      return ["admin.access", "admin.overview", "users.read", "audit.read", "content.read"];
    case "editor":
      return ["admin.access", "content.read", "content.write"];
    case "reviewer":
      return ["admin.access", "content.read", "content.review"];
    case "contributor":
      return ["content.read"];
    default:
      return [];
  }
}

const PROTECTED_PREFIXES = [
  "/admin",
  "/dashboard",
  "/onboarding",
  "/parent",
  "/account",
  "/profile",
  "/contributor",
] as const;

/** Permission required to open an admin path (used for return destinations). */
export function canAccessAdminPath(permissions: readonly string[], path: string): boolean {
  if (path === "/admin/login") return false;
  if (path === "/admin") return permissions.includes("admin.overview");
  if (path.startsWith("/admin/users")) return permissions.includes("users.read");
  if (path.startsWith("/admin/audit-logs")) return permissions.includes("audit.read");
  if (path.startsWith("/admin/")) return permissions.includes("content.read");
  return false;
}

function stripLocale(path: string): string {
  const match = path.match(/^\/(en|hi)(\/.*)?$/);
  return match ? (match[2] ?? "/") : path;
}

/**
 * Validate an internal return destination. Rejects absolute URLs,
 * protocol-relative URLs, backslash tricks and non-app paths, so a crafted
 * `?next=` value can never become an open redirect. Returns a locale-less
 * app path (next-intl applies the active locale) or null.
 */
export function sanitizeReturnPath(intended: string | null | undefined): string | null {
  if (!intended || typeof intended !== "string") return null;
  const trimmed = intended.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;
  const [withoutQuery] = trimmed.split(/[?#]/);
  const path = stripLocale(withoutQuery || "/");
  const allowed = PROTECTED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return allowed ? path : null;
}

/**
 * Resolve where an account belongs. Priority order is deliberate:
 * unauthenticated → auth error → unverified → account unavailable →
 * blocked → unprovisioned → staff → parent → student onboarding state.
 */
export function resolveHome(input: ResolveHomeInput): HomeDecision {
  const intended = sanitizeReturnPath(input.intendedPath);

  if (input.authStatus === "unauthenticated") {
    // Admin areas route to the localized admin login, everything else to the
    // standard login; the intended admin destination is preserved by the
    // admin shell's own guard once signed in.
    if (intended?.startsWith("/admin")) {
      return { type: "redirect", path: "/admin/login", reason: "admin-login" };
    }
    return { type: "redirect", path: "/login", reason: "unauthenticated" };
  }

  if (input.authStatus === "auth-error") {
    return { type: "error", reason: "auth-error" };
  }

  if (input.authStatus === "verification-required") {
    return { type: "redirect", path: "/verify-email", reason: "verification-required" };
  }

  if (input.backendAvailable === false) {
    // Verified cloud Auth identity, but no trusted provisioning backend
    // (Spark). Never infer roles/permissions client-side; park at /account.
    return { type: "redirect", path: "/account", reason: "awaiting-backend-provisioning" };
  }

  const account = input.account;
  if (account?.reason === "awaiting-backend-provisioning" && !account.provisioned) {
    return { type: "redirect", path: "/account", reason: "awaiting-backend-provisioning" };
  }
  if (!account) {
    // Backend unavailable is NOT "unprovisioned": surface a recoverable
    // error instead of sending the user into account-type selection.
    return { type: "error", reason: "account-unavailable" };
  }

  if (account.provisioned && account.accountStatus && account.accountStatus !== "active") {
    return { type: "redirect", path: "/account", reason: "blocked-account" };
  }

  if (!account.provisioned) {
    return { type: "redirect", path: "/account", reason: "unprovisioned" };
  }

  const role = account.role ?? null;

  if (isStaffRole(role)) {
    const perms = input.permissions ?? permissionsForRoleLocal(role);
    if (intended && canAccessAdminPath(perms, intended)) {
      return { type: "redirect", path: intended, reason: "intended" };
    }
    const landing = adminLandingPath(role, perms);
    return {
      type: "redirect",
      path: landing,
      reason: landing === "/admin" ? "staff-overview" : "staff-content",
    };
  }

  if (role === "parent" || account.accountKind === "parent") {
    if (intended === "/parent" || intended === "/account") {
      return { type: "redirect", path: intended, reason: "intended" };
    }
    return { type: "redirect", path: "/parent", reason: "parent" };
  }

  if (role === "contributor" || account.accountKind === "contributor") {
    if (intended?.startsWith("/contributor")) {
      return { type: "redirect", path: intended, reason: "intended" };
    }
    return { type: "redirect", path: "/contributor", reason: "contributor" };
  }

  // Student / adult learner (and any other provisioned non-staff account).
  if (input.onboardingComplete === true) {
    if (
      intended === "/dashboard" ||
      intended === "/profile" ||
      intended === "/account" ||
      intended === "/onboarding"
    ) {
      return { type: "redirect", path: intended, reason: "intended" };
    }
    return { type: "redirect", path: "/dashboard", reason: "onboarding-complete" };
  }
  if (input.onboardingComplete === false) {
    if (intended === "/onboarding" || intended === "/account") {
      return { type: "redirect", path: intended, reason: "intended" };
    }
    return { type: "redirect", path: "/onboarding", reason: "onboarding-incomplete" };
  }
  // Onboarding state unknown: the account page resolves it without a loop.
  return { type: "redirect", path: "/account", reason: "unprovisioned" };
}
