import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";
import { SEEDED_COLLECTIONS } from "./lib/seed-data";

/**
 * Destructive emulator reset (explicit opt-in).
 *
 * This clears data in the RUNNING emulator only. Persistent exports under
 * GYANICHACHA_EMULATOR_DATA_DIR are not touched; a later export will overwrite
 * them with the cleared state. Always take `npm run firebase:backup` first.
 *
 * Refuses to run without the literal `--yes` argument.
 */
async function main(): Promise<void> {
  if (!process.argv.slice(2).includes("--yes")) {
    throw new Error(
      "Refusing to reset emulator data without explicit confirmation. " +
        "Run `npm run firebase:reset -- --yes` after taking `npm run firebase:backup`. " +
        "Persistent exports are not modified by this script.",
    );
  }

  const environment = assertSafeEmulatorEnvironment();
  const db = getAdminDb();
  const projectId = getAdminProjectId();

  if (projectId !== environment.projectId) {
    throw new Error(`Admin project "${projectId}" does not match verified project.`);
  }

  console.log(`Resetting emulator data for project "${projectId}".`);
  console.log("Saved exports under the emulator data directory are not modified.");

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
