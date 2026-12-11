import type { Auth } from "firebase-admin/auth";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";
import { buildSeedDocuments, DEMO_PASSWORD, SEED_USERS, type SeedUser } from "./lib/seed-data";

const BATCH_SIZE = 400;

function getErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }

  return undefined;
}

async function upsertDemoUser(auth: Auth, user: SeedUser): Promise<void> {
  const properties = {
    email: user.email,
    password: DEMO_PASSWORD,
    displayName: user.displayName,
    emailVerified: true,
    disabled: false,
  };

  try {
    await auth.createUser({ uid: user.uid, ...properties });
  } catch (error) {
    const code = getErrorCode(error);

    if (code !== "auth/uid-already-exists" && code !== "auth/email-already-exists") {
      throw error;
    }

    const existing = await auth.getUser(user.uid).catch(() => null);

    if (!existing) {
      throw new Error(
        `Cannot seed ${user.uid}: ${user.email} already belongs to another emulator user.`,
      );
    }

    await auth.updateUser(user.uid, properties);
  }

  // Privileged roles are assigned only through the Admin SDK.
  await auth.setCustomUserClaims(user.uid, { role: user.role });
}

async function seedFirestore(): Promise<Map<string, number>> {
  const db = getAdminDb();
  const documents = buildSeedDocuments();
  const counts = new Map<string, number>();

  for (let index = 0; index < documents.length; index += BATCH_SIZE) {
    const batch = db.batch();
    const chunk = documents.slice(index, index + BATCH_SIZE);

    for (const document of chunk) {
      batch.set(db.collection(document.collection).doc(document.id), document.data);
      counts.set(document.collection, (counts.get(document.collection) ?? 0) + 1);
    }

    await batch.commit();
  }

  return counts;
}

async function main(): Promise<void> {
  const environment = assertSafeEmulatorEnvironment();
  const auth = getAdminAuth();
  getAdminDb();
  const projectId = getAdminProjectId();

  if (projectId !== environment.projectId) {
    throw new Error(`Admin project "${projectId}" does not match verified project.`);
  }

  console.log(`Seeding synthetic data into emulator project "${projectId}".`);

  for (const user of SEED_USERS) {
    await upsertDemoUser(auth, user);
  }

  const counts = await seedFirestore();

  console.log(`Seeded ${SEED_USERS.length} Auth users with custom claims.`);
  for (const [collection, count] of [...counts.entries()].sort(([left], [right]) =>
    left.localeCompare(right),
  )) {
    console.log(`  ${collection}: ${count}`);
  }

  console.log(
    `Demo password for all seeded accounts: ${DEMO_PASSWORD} (synthetic, emulator only).`,
  );
  console.log("Seed complete. All content is development-only.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
