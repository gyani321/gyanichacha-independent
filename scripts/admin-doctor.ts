import { resolve } from "node:path";
import { getAdminAuth, getAdminDb, getAdminProjectId } from "../src/lib/firebase/admin-core";
import { assertSafeEmulatorEnvironment } from "./lib/emulator-guard";
import {
  AdminRecoveryError,
  checkPort,
  errorCode,
  functionsBuildState,
  isConnectivityFailure,
  probeAuth,
  probeFirestore,
  probeFunctions,
} from "./lib/admin-diagnostics";
import { isAdminRole } from "../functions/src/modules/admin/permissions";

/**
 * Read-only administrator diagnostic (Phase 5B.1B).
 *
 *   npm run admin:doctor -- --email admin@example.test
 *
 * Inspects the Auth identity, users/{uid}, authoritative role, account status
 * and the role custom claim. It never writes and never prints passwords,
 * tokens or credentials.
 */

function parseEmail(argv: string[]): string {
  const index = argv.indexOf("--email");
  const email = index >= 0 ? argv[index + 1] : undefined;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AdminRecoveryError(
      "environment",
      "Usage: npm run admin:doctor -- --email <synthetic-admin-email>",
    );
  }
  return email;
}

function line(label: string, value: string): void {
  console.log(`[doctor] ${label.padEnd(26, " ")} ${value}`);
}

async function main(): Promise<void> {
  const email = parseEmail(process.argv.slice(2));
  const auth = getAdminAuth();
  const db = getAdminDb();
  const projectId = getAdminProjectId();

  try {
    const environment = assertSafeEmulatorEnvironment();
    if (projectId !== environment.projectId || projectId !== "demo-gyanichacha") {
      throw new AdminRecoveryError(
        "project",
        `Refusing to inspect project "${projectId}". Only demo-gyanichacha in emulator mode is allowed.`,
      );
    }
  } catch (error) {
    if (error instanceof AdminRecoveryError) throw error;
    throw new AdminRecoveryError(
      "environment",
      `Incorrect project or environment. ${error instanceof Error ? error.message : error}`,
    );
  }

  const repoRoot = resolve(process.cwd());
  const problems: string[] = [];

  line("Project", `${projectId} (emulator)`);
  line("Auth emulator", process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "(unset)");
  line("Firestore emulator", process.env.FIRESTORE_EMULATOR_HOST ?? "(unset)");

  const authReady = await probeAuth(auth);
  const firestoreReady = await probeFirestore(db);
  line("Auth connectivity", authReady ? "reachable" : "UNREACHABLE");
  line("Firestore connectivity", firestoreReady ? "reachable" : "UNREACHABLE");
  if (!authReady) {
    problems.push(
      `Authentication Emulator is unreachable at ${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "(unset)"}`,
    );
  }
  if (!firestoreReady) {
    problems.push(
      `Firestore Emulator is unreachable at ${process.env.FIRESTORE_EMULATOR_HOST ?? "(unset)"}`,
    );
  }

  const build = functionsBuildState(repoRoot);
  const functionsPort = await checkPort(5001);
  const functionsReady = functionsPort && (await probeFunctions());
  line(
    "Functions build",
    build.ready ? (build.stale ? "stale (source newer)" : "present") : `MISSING (${build.reason})`,
  );
  line(
    "Functions emulator",
    functionsReady
      ? "ready (healthCheck ok)"
      : functionsPort
        ? "port 5001 open, healthCheck FAILING"
        : "not ready",
  );
  if (!build.ready) problems.push("Functions are not built (npm run functions:build)");
  if (!functionsReady) problems.push("Functions Emulator is not serving healthCheck on port 5001");

  if (!authReady) {
    line("Identity", "not inspected (Auth emulator unreachable)");
    report(problems);
    return;
  }

  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    if (errorCode(error) === "auth/user-not-found") {
      line("Identity", "MISSING (no user with this email)");
      problems.push(
        `Authentication identity missing for ${email}; register and verify that synthetic identity first`,
      );
    } else if (isConnectivityFailure(error)) {
      line("Identity", "not inspected (Auth emulator became unreachable)");
      problems.push("Authentication Emulator became unreachable during lookup");
    } else {
      line("Identity", `lookup failed (${errorCode(error) ?? "no code"})`);
      problems.push(`Auth lookup failed: ${error instanceof Error ? error.message : error}`);
    }
    report(problems);
    return;
  }

  line("Identity", `found (uid ${user.uid})`);
  line("Email verified", user.emailVerified ? "yes" : "NO");
  line("Auth disabled", user.disabled ? "YES" : "no");
  if (!user.emailVerified) problems.push("Email is not verified in the Auth emulator");
  if (user.disabled) problems.push("Auth identity is disabled");

  const claimRole = typeof user.customClaims?.role === "string" ? user.customClaims.role : "(none)";
  line("Custom claim role", claimRole);

  if (!firestoreReady) {
    line("Users document", "not inspected (Firestore emulator unreachable)");
    report(problems);
    return;
  }

  const snapshot = await db.doc(`users/${user.uid}`).get();
  if (!snapshot.exists) {
    line("Users document", "MISSING");
    problems.push(
      "users/{uid} document is missing; run the bootstrap once the identity is verified",
    );
    report(problems);
    return;
  }

  const data = snapshot.data() ?? {};
  const storedRole = typeof data.role === "string" ? data.role : "(none)";
  const accountStatus = typeof data.accountStatus === "string" ? data.accountStatus : "(none)";
  const accountKind = typeof data.accountKind === "string" ? data.accountKind : "(none)";

  line("Users document", "present");
  line("Stored role", storedRole);
  line("Account kind", accountKind);
  line("Account status", accountStatus);
  line("Admin access", isAdminRole(storedRole) ? "yes" : "no");

  if (data.uid !== undefined && data.uid !== user.uid) {
    problems.push(`users/${user.uid}.uid is "${String(data.uid)}"`);
  }
  if (data.email !== undefined && data.email !== user.email) {
    problems.push(`users/${user.uid}.email does not match the Auth email`);
  }
  if (storedRole !== claimRole) {
    problems.push(`role mismatch: users document="${storedRole}", custom claim="${claimRole}"`);
  }
  if (!isAdminRole(storedRole)) {
    problems.push(`stored role "${storedRole}" has no admin.access permission`);
  }
  if (accountStatus !== "active") {
    problems.push(`account status is "${accountStatus}", expected "active"`);
  }

  report(problems);
}

function report(problems: string[]): void {
  if (problems.length === 0) {
    console.log("[doctor] Verdict: READY — identity, role and claim are consistent.");
    return;
  }
  console.log("[doctor] Verdict: NOT READY");
  for (const problem of problems) console.log(`[doctor]  - ${problem}`);
  process.exitCode = 1;
}

main().catch((error: unknown) => {
  if (error instanceof AdminRecoveryError) {
    console.error(`[doctor] ${error.code}: ${error.message}`);
  } else {
    console.error(`[doctor] ${error instanceof Error ? error.message : error}`);
  }
  process.exitCode = 1;
});
