import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";

/**
 * Emulator-only administrator bootstrap (Phase 5A).
 *
 * Promotes ONE explicitly designated, already-registered synthetic emulator
 * identity to an administrative role. Run via:
 *   npm run admin:bootstrap -- --email <synthetic-email> --role super-admin
 *
 * Refuses every non-demo/emulator target (guard + project assertion).
 * No passwords are embedded or accepted; no public endpoint exists.
 * Idempotent: re-running reapplies the same role and records an audit entry.
 */

const ADMIN_ROLES = ["super-admin", "admin", "editor", "reviewer"] as const;
type AdminRole = (typeof ADMIN_ROLES)[number];

function parseArgs(argv: string[]): { email: string; role: AdminRole } {
  let email: string | undefined;
  let role: AdminRole = "super-admin";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--email") email = argv[++i];
    else if (arg === "--role") {
      const value = argv[++i];
      if (!(ADMIN_ROLES as readonly string[]).includes(value ?? "")) {
        throw new Error(`--role must be one of: ${ADMIN_ROLES.join(", ")}`);
      }
      role = value as AdminRole;
    } else {
      throw new Error(`Unknown argument "${arg}". Usage: --email <email> [--role <role>]`);
    }
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run admin:bootstrap -- --email <synthetic-email> --role <role>");
  }
  return { email, role };
}

async function main(): Promise<void> {
  const { email, role } = parseArgs(process.argv.slice(2));
  const environment = assertSafeEmulatorEnvironment();
  const auth = getAdminAuth();
  const db = getAdminDb();
  const projectId = getAdminProjectId();
  if (projectId !== environment.projectId || projectId !== "demo-gyanichacha") {
    throw new Error(`Refusing to bootstrap administrators for project "${projectId}".`);
  }

  const user = await auth.getUserByEmail(email).catch(() => null);
  if (!user) {
    throw new Error(
      `No emulator user with email ${email}. Register/seed that synthetic identity first.`,
    );
  }
  if (!user.emailVerified) {
    throw new Error(`Refusing to bootstrap unverified identity ${email}. Verify the email first.`);
  }

  const accountKind = role === "super-admin" ? "super-admin" : role === "admin" ? "admin" : "staff";
  const ref = db.doc(`users/${user.uid}`);
  const now = FieldValue.serverTimestamp();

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

  await auth.setCustomUserClaims(user.uid, { role });
  console.log(`Bootstrapped ${email} (${user.uid}) as ${role} in emulator project ${projectId}.`);
  console.log("Sign in with that identity; callables recheck the stored role on every request.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
