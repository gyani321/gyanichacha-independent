import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertCloudToolEnvironment } from "./lib/cloud-reference";

/**
 * Grant/revoke UID-bound cloud staging tester membership (Phase 5J.1).
 *
 * DRY-RUN BY DEFAULT. The trusted Next.js Spark backend (and future Blaze
 * staging) re-reads `stagingTesters/{uid}` on every callable; without an
 * active, verified, unexpired document the account stays at the awaiting
 * hub. `--apply` requires `--project gyanichacha-913e9 --confirm
 * gyanichacha-913e9` plus ADC. `--revoke` flips status to "revoked".
 * Membership alone grants no role — provisioning/roles stay separate.
 *
 *   npx tsx scripts/grant-cloud-staging-tester.ts --uid <uid> [--days 30]
 *   npx tsx scripts/grant-cloud-staging-tester.ts --uid <uid> --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
 */

function parseArgs(argv: string[]): {
  apply: boolean;
  revoke: boolean;
  uid?: string;
  days: number;
  project?: string;
  confirm?: string;
} {
  const out: {
    apply: boolean;
    revoke: boolean;
    uid?: string;
    days: number;
    project?: string;
    confirm?: string;
  } = { apply: false, revoke: false, days: 30 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") continue;
    if (arg === "--apply") out.apply = true;
    else if (arg === "--revoke") out.revoke = true;
    else if (arg === "--uid") out.uid = argv[++i];
    else if (arg === "--project") out.project = argv[++i];
    else if (arg === "--confirm") out.confirm = argv[++i];
    else if (arg === "--days") {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < 1 || value > 365) {
        throw new Error("--days must be an integer between 1 and 365.");
      }
      out.days = value;
    } else throw new Error(`Unknown argument "${arg}".`);
  }
  return out;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (!args.uid) throw new Error("Usage: --uid <firebase-auth-uid> [--days <1-365>] [--revoke]");

  if (!args.apply) {
    console.log(
      `[dry-run] Would ${args.revoke ? "REVOKE" : `GRANT (${args.days}d)`} staging membership for UID ${args.uid} in gyanichacha-913e9. No writes.`,
    );
    console.log(
      "[dry-run] To apply (owner approval required): add --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9",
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
  const ref = db.doc(`stagingTesters/${args.uid}`);
  const now = FieldValue.serverTimestamp();

  if (args.revoke) {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("No staging membership exists to revoke.");
      tx.update(ref, { status: "revoked", updatedAt: now });
      tx.set(db.collection("auditLogs").doc(), {
        action: "cloud_staging_tester_revoked",
        actorUid: args.uid,
        subjectUid: args.uid,
        source: "grant-cloud-staging-tester-script",
        createdAt: now,
        schemaVersion: 1,
      });
    });
    console.log(`Revoked staging membership for UID ${args.uid}.`);
    return;
  }

  if (!user.emailVerified) {
    throw new Error("Refusing staging membership for an unverified identity.");
  }
  if (user.disabled) throw new Error("Refusing staging membership for a disabled identity.");

  const expiresAt = new Date(Date.now() + args.days * 24 * 60 * 60 * 1000);
  await db.runTransaction(async (tx) => {
    tx.set(ref, {
      uid: args.uid,
      email: user.email ?? null,
      status: "active",
      emailVerified: true,
      grantedBySource: "grant-cloud-staging-tester-script",
      expiresAt,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
    });
    tx.set(db.collection("auditLogs").doc(), {
      action: "cloud_staging_tester_granted",
      actorUid: args.uid,
      subjectUid: args.uid,
      expiresAt,
      source: "grant-cloud-staging-tester-script",
      createdAt: now,
      schemaVersion: 1,
    });
  });
  console.log(
    `Granted staging membership for UID ${args.uid} until ${expiresAt.toISOString()} (membership grants no role by itself).`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
