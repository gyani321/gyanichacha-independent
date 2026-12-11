import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";
import { SEEDED_COLLECTIONS } from "./lib/seed-data";

async function main(): Promise<void> {
  const environment = assertSafeEmulatorEnvironment();
  const db = getAdminDb();
  const projectId = getAdminProjectId();

  if (projectId !== environment.projectId) {
    throw new Error(`Admin project "${projectId}" does not match verified project.`);
  }

  console.log(`Resetting emulator data for project "${projectId}".`);

  for (const collectionName of SEEDED_COLLECTIONS) {
    await db.recursiveDelete(db.collection(collectionName));
    console.log(`  cleared ${collectionName}`);
  }

  const auth = getAdminAuth();
  const listedUsers = await auth.listUsers(1000);
  const demoUsers = listedUsers.users.filter(
    (user) => user.uid.startsWith("demo_") || user.email?.endsWith("@example.test"),
  );

  await Promise.all(demoUsers.map((user) => auth.deleteUser(user.uid)));

  console.log(`Removed ${demoUsers.length} demo Auth users.`);
  console.log("Reset complete. Firebase Storage objects are not deleted by this script.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
