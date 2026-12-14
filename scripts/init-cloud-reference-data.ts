import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import {
  assertCloudToolEnvironment,
  planReferenceWrites,
  validateReferenceManifest,
  type ReferenceRecord,
} from "./lib/cloud-reference";

/**
 * Trusted, project-pinned cloud reference-data initializer (Phase 5J).
 *
 * DRY-RUN BY DEFAULT. `--apply` additionally requires `--project
 * gyanichacha-913e9 --confirm gyanichacha-913e9`. Idempotent,
 * create-only (existing differing documents abort the run — no silent
 * overwrites), bounded by the pure validator in `lib/cloud-reference`.
 * Never imports emulator data. Admin credentials come from ADC only.
 *
 *   npx tsx scripts/init-cloud-reference-data.ts                (dry-run)
 *   npx tsx scripts/init-cloud-reference-data.ts --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9
 */

function parseArgs(argv: string[]): { apply: boolean; project?: string; confirm?: string } {
  const out: { apply: boolean; project?: string; confirm?: string } = { apply: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") continue;
    if (arg === "--apply") out.apply = true;
    else if (arg === "--project") out.project = argv[++i];
    else if (arg === "--confirm") out.confirm = argv[++i];
    else throw new Error(`Unknown argument "${arg}".`);
  }
  return out;
}

function loadManifest(): ReferenceRecord[] {
  const path = resolve(process.cwd(), "scripts/data/cloud-reference-manifest.json");
  const parsed = JSON.parse(readFileSync(path, "utf8")) as { records: ReferenceRecord[] };
  return parsed.records;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const records = loadManifest();
  const validation = validateReferenceManifest(records);
  if (!validation.valid) {
    throw new Error(`Manifest validation failed:\n- ${validation.errors.join("\n- ")}`);
  }

  if (!args.apply) {
    console.log(`[dry-run] ${records.length} reference records validated; no writes planned.`);
    for (const record of records) {
      console.log(`  CREATE? ${record.collection}/${record.id}`);
    }
    console.log(
      "[dry-run] To apply (owner approval required): " +
        "npm run cloud:reference:init -- --apply --project gyanichacha-913e9 --confirm gyanichacha-913e9",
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
  const db = getAdminDb();
  if (getAdminProjectId() !== args.project) {
    throw new Error(`Admin project resolved to "${getAdminProjectId()}"; refusing.`);
  }

  const existing = new Map<string, Readonly<Record<string, unknown>> | null>();
  for (const record of records) {
    const snap = await db.doc(`${record.collection}/${record.id}`).get();
    existing.set(
      `${record.collection}/${record.id}`,
      snap.exists ? (snap.data() as Record<string, unknown>) : null,
    );
  }
  const plan = planReferenceWrites(records, existing);
  const conflicts = plan.filter((entry) => entry.action === "conflict");
  if (conflicts.length > 0) {
    throw new Error(
      `Conflicts (existing differing documents, refusing to overwrite): ${conflicts
        .map((c) => c.key)
        .join(", ")}`,
    );
  }
  const toCreate = records.filter((record) =>
    plan.some(
      (entry) => entry.key === `${record.collection}/${record.id}` && entry.action === "create",
    ),
  );
  const batch = db.batch();
  const now = FieldValue.serverTimestamp();
  for (const record of toCreate) {
    batch.set(db.doc(`${record.collection}/${record.id}`), {
      ...record.data,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: "cloud-reference-manifest-v1",
    });
  }
  await batch.commit();
  console.log(
    `Reference init complete for ${args.project}: ${toCreate.length} created, ${
      plan.length - toCreate.length
    } already identical (skipped).`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
