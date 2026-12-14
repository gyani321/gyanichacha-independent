/**
 * Pure validation/planning for the cloud reference-data initializer
 * (Phase 5J). No Admin SDK, no network — unit-testable.
 *
 * Policy: allowlisted collections only, stable slug IDs, bounded record
 * count, no sensitive field names, idempotent planning (missing → create,
 * identical → skip, differing → conflict/abort, never overwrite).
 */

export const CLOUD_REFERENCE_PROJECT_ID = "gyanichacha-913e9";
export const DEMO_PROJECT_ID_REF = "demo-gyanichacha";
export const MAX_REFERENCE_RECORDS = 50;

export const ALLOWED_REFERENCE_COLLECTIONS = [
  "boards",
  "gradeConfigs",
  "streams",
  "subjects",
  "curricula",
] as const;
export type ReferenceCollection = (typeof ALLOWED_REFERENCE_COLLECTIONS)[number];

export interface ReferenceRecord {
  readonly collection: string;
  readonly id: string;
  readonly data: Readonly<Record<string, unknown>>;
}

const FORBIDDEN_FIELD = /(password|token|secret|privatekey|answerkey|consent|email)/i;
const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,79}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateReferenceManifest(
  records: readonly ReferenceRecord[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(records) || records.length === 0) {
    return { valid: false, errors: ["Manifest must contain at least one record."] };
  }
  if (records.length > MAX_REFERENCE_RECORDS) {
    errors.push(`Manifest has ${records.length} records; bound is ${MAX_REFERENCE_RECORDS}.`);
  }
  const seen = new Set<string>();
  for (const record of records) {
    const key = `${record.collection}/${record.id}`;
    if (!(ALLOWED_REFERENCE_COLLECTIONS as readonly string[]).includes(record.collection)) {
      errors.push(`Collection "${record.collection}" is not allowlisted.`);
      continue;
    }
    if (!ID_PATTERN.test(record.id)) errors.push(`ID "${record.id}" is not a stable slug.`);
    if (seen.has(key)) errors.push(`Duplicate record ${key}.`);
    seen.add(key);
    if (!isPlainObject(record.data) || Object.keys(record.data).length === 0) {
      errors.push(`Record ${key} has no data object.`);
      continue;
    }
    for (const field of Object.keys(record.data)) {
      if (FORBIDDEN_FIELD.test(field)) {
        errors.push(`Record ${key} contains forbidden field "${field}".`);
      }
    }
    if (record.data.status !== undefined && !["draft", "published", "archived"].includes(String(record.data.status))) {
      errors.push(`Record ${key} has invalid status "${String(record.data.status)}".`);
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Fields the initializer itself owns; excluded from identity comparison. */
const SERVER_MANAGED_FIELDS = new Set(["createdAt", "updatedAt", "schemaVersion", "source"]);

function canonicalSubset(
  data: Readonly<Record<string, unknown>>,
  keys: readonly string[],
): string {
  const subset: Record<string, unknown> = {};
  for (const key of [...keys].sort()) {
    if (!SERVER_MANAGED_FIELDS.has(key) && key in data) subset[key] = data[key];
  }
  return JSON.stringify(subset);
}

export type ReferencePlanAction = "create" | "skip-identical" | "conflict";

export interface ReferencePlanEntry {
  readonly key: string;
  readonly action: ReferencePlanAction;
}

/**
 * Plan writes against existing remote data (collection/id → data | null).
 * Any conflict aborts the whole apply in the caller — no partial overwrites.
 */
export function planReferenceWrites(
  records: readonly ReferenceRecord[],
  existing: ReadonlyMap<string, Readonly<Record<string, unknown>> | null>,
): ReferencePlanEntry[] {
  return records.map((record) => {
    const key = `${record.collection}/${record.id}`;
    const current = existing.get(key) ?? null;
    if (!current) return { key, action: "create" as const };
    const keys = Object.keys(record.data);
    return canonicalSubset(current, keys) === canonicalSubset(record.data, keys)
      ? { key, action: "skip-identical" as const }
      : { key, action: "conflict" as const };
  });
}

const EMULATOR_ENV_KEYS = [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
  "STORAGE_EMULATOR_HOST",
  "FUNCTIONS_EMULATOR",
  "FIREBASE_EMULATOR_HUB",
] as const;

/** Fail-closed environment guard for every remote-write tool. */
export function assertCloudToolEnvironment(
  env: Readonly<Record<string, string | undefined>>,
  projectId: string,
): void {
  const present = EMULATOR_ENV_KEYS.filter((key) => env[key] !== undefined && env[key] !== "");
  if (present.length > 0) {
    throw new Error(
      `Refusing cloud operation: emulator host variables are set (${present.join(", ")}). ` +
        "Unset them; cloud tools must never target emulators.",
    );
  }
  if (env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") {
    throw new Error("Refusing cloud operation while NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true.");
  }
  if (projectId === DEMO_PROJECT_ID_REF) {
    throw new Error("Refusing cloud operation for the demo/emulator project.");
  }
  if (projectId !== CLOUD_REFERENCE_PROJECT_ID) {
    throw new Error(
      `Refusing cloud operation for project "${projectId}". Allowlist: ${CLOUD_REFERENCE_PROJECT_ID}.`,
    );
  }
}
