import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertCloudToolEnvironment } from "./lib/cloud-reference";

/**
 * Trusted cloud administrator bootstrap (Phase 5J) — separate from the
 * emulator-only `admin:bootstrap`, which is preserved unchanged.
 *
 * DRY-RUN BY DEFAULT. `--apply` requires `--project gyanichacha-913e9
 * --confirm gyanichacha-913e9`, an existing VERIFIED Auth identity (by UID),
 * and refuses learner/parent account conversion. Idempotent; writes the
 * `users/{uid}` role doc + custom claim + audit entry and verifies
 * claim/document consistency. First-registered users are never promoted
 * implicitly. ADC credentials only; nothing is created during this phase
 * without specific owner approval.
 *
 *   npx tsx scripts/bootstrap-cloud-admin.ts --uid <uid> --role super-admin            (dry-run)
 *   npx tsx scripts/bootstrap-cloud-admin.ts --uid <uid> --role super-admin --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
 */

const ADMIN_ROLES = ["super-admin", "admin", "editor", "reviewer"] as const;
type AdminRole = (typeof ADMIN_ROLES)[number];
const LEARNER_KINDS = new Set(["student", "adult-learner", "parent", "guardian-managed-learner"]);
const LEARNER_ROLES = new Set(["student", "parent"]);

function parseArgs(argv: string[]): {
  apply: boolean;
  uid?: string;
  role: AdminRole;
  project?: string;
  confirm?: string;
} {
  const out: { apply: boolean; uid?: string; role: AdminRole; project?: string; confirm?: string } =
    { apply: false, role: "super-admin" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") continue;
    if (arg === "--apply") out.apply = true;
    else if (arg === "--uid") out.uid = argv[++i];
    else if (arg === "--project") out.project = argv[++i];
    else if (arg === "--confirm") out.confirm = argv[++i];
    else if (arg === "--role") {
      const value = argv[++i];
      if (!(ADMIN_ROLES as readonly string[]).includes(value ?? "")) {
        throw new Error(`--role must be one of: ${ADMIN_ROLES.join(", ")}`);
      }
      out.role = value as AdminRole;
    } else throw new Error(`Unknown argument "${arg}".`);
  }
  return out;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (!args.uid) throw new Error("Usage: --uid <firebase-auth-uid> [--role <role>] [--apply ...]");

  if (!args.apply) {
    console.log(
      `[dry-run] Would promote UID ${args.uid} to ${args.role} in gyanichacha-913e9 ` +
        "(verified identity, no learner/parent conversion, claim+doc+audit, idempotent). No writes.",
    );
    console.log(
      "[dry-run] To apply (specific owner approval required): add --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9",
    );
    return;
  }

  if (!args.project || !args.confirm || args.project !== args.confirm) {
    throw new Error("--apply requires --project and --confirm with identical values.");
  }
  assertCloudToolEnvironment(process.env, args.project);

  process.env.FIREBASE_ADMIN_PROJECT_ID = args.project;
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = args.project;
  process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS = "false";
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (getAdminProjectId() !== args.project) {
    throw new Error(`Admin project resolved to "${getAdminProjectId()}"; refusing.`);
  }

  const user = await auth.getUser(args.uid);
  if (!user.emailVerified) throw new Error("Refusing unverified identity for admin bootstrap.");
  if (user.disabled) throw new Error("Refusing disabled identity for admin bootstrap.");

  const ref = db.doc(`users/${args.uid}`);
  const existingSnap = await ref.get();
  if (existingSnap.exists) {
    const data = (existingSnap.data() ?? {}) as Record<string, unknown>;
    if (data.accountStatus !== undefined && data.accountStatus !== "active") {
      throw new Error("Refusing non-active account for admin bootstrap.");
    }
    if (
      LEARNER_KINDS.has(String(data.accountKind ?? "")) ||
      LEARNER_ROLES.has(String(data.role ?? ""))
    ) {
      throw new Error("Refusing to convert a learner/parent account into an administrator.");
    }
  }

  const accountKind =
    args.role === "super-admin" ? "super-admin" : args.role === "admin" ? "admin" : "staff";
  const now = FieldValue.serverTimestamp();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      tx.update(ref, {
        role: args.role,
        accountKind,
        accountStatus: "active",
        emailVerified: true,
        updatedAt: now,
      });
    } else {
      tx.set(ref, {
        uid: args.uid,
        email: user.email ?? null,
        emailVerified: true,
        displayName: user.displayName ?? null,
        photoURL: user.photoURL ?? null,
        role: args.role,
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
      action: "cloud_admin_bootstrapped",
      actorUid: args.uid,
      subjectUid: args.uid,
      grantedRole: args.role,
      source: "bootstrap-cloud-admin-script",
      createdAt: now,
      schemaVersion: 1,
    });
  });

  await auth.setCustomUserClaims(args.uid, { role: args.role });
  const refreshed = await auth.getUser(args.uid);
  const docRole = ((await ref.get()).data() as Record<string, unknown> | undefined)?.role;
  if (refreshed.customClaims?.role !== args.role || docRole !== args.role) {
    throw new Error(
      `Claim/document inconsistency after bootstrap: claim=${String(refreshed.customClaims?.role)}, doc=${String(docRole)}.`,
    );
  }
  console.log(
    `Bootstrapped UID ${args.uid} as ${args.role} in ${args.project}; claim and users doc agree.`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
