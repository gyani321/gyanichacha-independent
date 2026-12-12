import { resolve } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";
import {
  AdminRecoveryError,
  assertAuthReachable,
  assertFirestoreReachable,
  assertFunctionsReady,
  errorCode,
  isConnectivityFailure,
} from "./lib/admin-diagnostics";

/**
 * Emulator-only administrator bootstrap (Phase 5A, hardened in Phase 5B.1B).
 *
 * Promotes ONE explicitly designated, already-registered synthetic emulator
 * identity to an administrative role. Run via:
 *   npm run admin:bootstrap -- --email <synthetic-email> --role super-admin
 *
 * Refuses every non-demo/emulator target (guard + project assertion).
 * No passwords are embedded or accepted; no public endpoint exists.
 * Idempotent: re-running reapplies the same role and records an audit entry.
 * It never creates an Auth identity and never promotes a learner/parent account.
 */

const ADMIN_ROLES = ["super-admin", "admin", "editor", "reviewer"] as const;
type AdminRole = (typeof ADMIN_ROLES)[number];

const LEARNER_ACCOUNT_KINDS = new Set(["student", "adult-learner", "parent"]);
const LEARNER_ROLES = new Set(["student", "parent"]);

function parseArgs(argv: string[]): { email: string; role: AdminRole } {
  let email: string | undefined;
  let role: AdminRole = "super-admin";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--email") email = argv[++i];
    else if (arg === "--role") {
      const value = argv[++i];
      if (!(ADMIN_ROLES as readonly string[]).includes(value ?? "")) {
        throw new AdminRecoveryError(
          "environment",
          `--role must be one of: ${ADMIN_ROLES.join(", ")}`,
        );
      }
      role = value as AdminRole;
    } else {
      throw new AdminRecoveryError(
        "environment",
        `Unknown argument "${arg}". Usage: --email <email> [--role <role>]`,
      );
    }
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AdminRecoveryError(
      "environment",
      "Usage: npm run admin:bootstrap -- --email <synthetic-email> --role <role>",
    );
  }
  return { email, role };
}

function verifyEnvironment(projectId: string): { projectId: string } {
  let environment;
  try {
    environment = assertSafeEmulatorEnvironment();
  } catch (error) {
    throw new AdminRecoveryError(
      "environment",
      `Incorrect project or environment. ${error instanceof Error ? error.message : error}`,
    );
  }
  if (projectId !== environment.projectId || projectId !== "demo-gyanichacha") {
    throw new AdminRecoveryError(
      "project",
      `Refusing to bootstrap administrators for project "${projectId}". ` +
        'Only "demo-gyanichacha" in emulator mode is allowed.',
    );
  }
  return { projectId };
}

async function main(): Promise<void> {
  const { email, role } = parseArgs(process.argv.slice(2));
  const auth = getAdminAuth();
  const db = getAdminDb();
  const { projectId } = verifyEnvironment(getAdminProjectId());

  // Distinguish "the suite is down" from "the identity is missing" before any
  // lookup. These failures used to share one misleading message (F-06).
  await assertAuthReachable(auth);
  await assertFirestoreReachable(db);
  await assertFunctionsReady(resolve(process.cwd()));

  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    if (errorCode(error) === "auth/user-not-found") {
      throw new AdminRecoveryError(
        "identity-missing",
        `Authentication identity missing: no emulator user with email ${email}. ` +
          "Register that synthetic identity, verify it in the Emulator UI, then re-run. " +
          "Bootstrap never creates accounts.",
      );
    }
    if (isConnectivityFailure(error)) {
      throw new AdminRecoveryError(
        "auth-unavailable",
        `Authentication Emulator became unreachable during lookup: ${error instanceof Error ? error.message : error}`,
      );
    }
    throw new AdminRecoveryError(
      "unknown",
      `Authentication lookup failed (${errorCode(error) ?? "no code"}): ${error instanceof Error ? error.message : error}`,
    );
  }

  if (!user.emailVerified) {
    throw new AdminRecoveryError(
      "identity-unverified",
      `Refusing to bootstrap unverified identity ${email}. ` +
        "Use the verification action link in the Auth Emulator UI, then re-run.",
    );
  }

  const ref = db.doc(`users/${user.uid}`);
  const existing = await ref.get();
  if (existing.exists) {
    const data = existing.data() ?? {};
    const accountStatus = typeof data.accountStatus === "string" ? data.accountStatus : "active";
    const existingRole = typeof data.role === "string" ? data.role : "";
    const accountKind = typeof data.accountKind === "string" ? data.accountKind : "";

    if (accountStatus !== "active") {
      throw new AdminRecoveryError(
        "account-conflict",
        `Existing account conflict: ${email} has status "${accountStatus}". ` +
          "Resolve the account state explicitly before assigning an admin role.",
      );
    }

    if (LEARNER_ACCOUNT_KINDS.has(accountKind) || LEARNER_ROLES.has(existingRole)) {
      throw new AdminRecoveryError(
        "account-conflict",
        `Existing account conflict: ${email} is a ${accountKind || existingRole} account. ` +
          "Do not convert learner/parent accounts into administrators. " +
          "Register a separate synthetic administrator identity instead.",
      );
    }

    if (existingRole && existingRole !== role) {
      console.log(
        `[bootstrap] Existing role "${existingRole}" will be replaced by "${role}" (explicit operator action).`,
      );
    }
  }

  const accountKind = role === "super-admin" ? "super-admin" : role === "admin" ? "admin" : "staff";
  const now = FieldValue.serverTimestamp();

  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) {
        tx.update(ref, {
          role,
          accountKind,
          accountStatus: "active",
          emailVerified: true,
          email: user.email ?? null,
          updatedAt: now,
        });
      } else {
        tx.set(ref, {
          uid: user.uid,
          email: user.email ?? null,
          emailVerified: true,
          displayName: user.displayName ?? null,
          photoURL: user.photoURL ?? null,
          role,
          accountKind,
          adminScopes: [],
          accountStatus: "active",
          authProviders: user.providerData.map((p) => p.providerId),
          preferredInterfaceLanguage: "en",
          preferredContentLanguage: "en",
          mfaEnabled: false,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
        });
      }
      tx.set(db.collection("auditLogs").doc(), {
        action: "admin_bootstrapped",
        actorUid: user.uid,
        subjectUid: user.uid,
        grantedRole: role,
        source: "bootstrap-admin-script",
        createdAt: now,
        schemaVersion: 1,
      });
    });
  } catch (error) {
    if (isConnectivityFailure(error)) {
      throw new AdminRecoveryError(
        "firestore-unavailable",
        `Firestore Emulator became unreachable during the account update: ${error instanceof Error ? error.message : error}`,
      );
    }
    throw new AdminRecoveryError(
      "unknown",
      `Account-state update failed: ${error instanceof Error ? error.message : error}`,
    );
  }

  try {
    await auth.setCustomUserClaims(user.uid, { role });
    const refreshed = await auth.getUser(user.uid);
    if (refreshed.customClaims?.role !== role) {
      throw new Error(
        `custom claim is "${String(refreshed.customClaims?.role)}", expected "${role}"`,
      );
    }
  } catch (error) {
    if (isConnectivityFailure(error)) {
      throw new AdminRecoveryError(
        "auth-unavailable",
        `Permission update failed: Authentication Emulator became unreachable: ${error instanceof Error ? error.message : error}`,
      );
    }
    throw new AdminRecoveryError(
      "permission-update-failed",
      `Permission update failed after the users/{uid} document was written: ` +
        `${error instanceof Error ? error.message : error}. ` +
        "Run `npm run admin:doctor -- --email <email>` to inspect the role/claim mismatch.",
    );
  }

  console.log(`Bootstrapped ${email} (${user.uid}) as ${role} in emulator project ${projectId}.`);
  console.log("Sign in with that identity; callables recheck the stored role on every request.");
  console.log(
    "If the browser already has a session, sign out and back in to refresh custom claims.",
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
