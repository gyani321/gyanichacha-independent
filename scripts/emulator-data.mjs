/**
 * Persistent emulator workflow (Phase 5B.1B).
 *
 *   npm run firebase:emulators            start with import + export-on-exit
 *   npm run firebase:emulators -- --fresh start clean (still exports on exit)
 *   npm run firebase:backup               timestamped snapshot from a running suite
 *   npm run firebase:doctor               read-only health/persistence report
 *   node scripts/emulator-data.mjs restore [--snapshot <name>]
 *
 * Data lives outside Git (default D:\GyaniChacha\emulator-data on Windows).
 * The project is locked to demo-gyanichacha. Nothing here seeds or resets data.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  assertDemoProjectEnvironment,
  assertFreeSpace,
  copySnapshotToCurrent,
  createSnapshotFrom,
  currentPath,
  DEFAULT_EMULATOR_PORTS,
  DEFAULT_MIN_FREE_MB,
  DEMO_PROJECT_ID,
  describeExport,
  describePortOccupants,
  EmulatorDataError,
  ensureLayout,
  findOpenPorts,
  freeMegabytes,
  functionsBuildStatus,
  hasExportData,
  isPortOpen,
  latestValidSnapshot,
  listSnapshots,
  quarantineDirectory,
  resolveDataRoot,
  resolveRepoRoot,
  restoreSnapshotToCurrent,
  rotateAutomaticSnapshots,
  validateExport,
} from "./lib/emulator-data.mjs";

const repoRoot = resolveRepoRoot();
const firebaseBin = join(repoRoot, "node_modules", "firebase-tools", "lib", "bin", "firebase.js");

function log(message) {
  console.log(`[emulators] ${message}`);
}

function fail(message) {
  throw new EmulatorDataError(message);
}

function commandExists(path) {
  if (!existsSync(path)) {
    fail(`Firebase CLI not found at ${path}. Run npm install.`);
  }
}

function run(command, args, options = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd: repoRoot,
      stdio: "inherit",
      shell: process.platform === "win32" && command === "npm",
      ...options,
    });
    child.once("error", rejectPromise);
    child.once("exit", (code, signal) => resolvePromise({ code: code ?? 1, signal }));
  });
}

function runFirebase(args) {
  commandExists(firebaseBin);
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [firebaseBin, ...args], {
      cwd: repoRoot,
      stdio: "inherit",
      env: process.env,
    });
    child.once("error", rejectPromise);
    child.once("exit", (code, signal) => resolvePromise({ code: code ?? 1, signal }));
  });
}

function minimumFreeMb() {
  const configured = Number(process.env.GYANICHACHA_EMULATOR_MIN_FREE_MB);
  return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_MIN_FREE_MB;
}

function resolveRoot() {
  assertDemoProjectEnvironment(repoRoot);
  const root = resolveDataRoot(repoRoot);
  ensureLayout(root);
  return root;
}

async function assertNoPortConflicts(root) {
  const open = await findOpenPorts();
  if (open.length > 0) {
    fail(
      `Emulator ports are already in use: ${describePortOccupants(open).join(", ")}. ` +
        "Stop the running suite (or its leftover process) before starting a persistent one. " +
        `Data directory: ${root}.`,
    );
  }
}

async function buildFunctions() {
  log("Building Cloud Functions before startup...");
  const result = await run("npm", ["run", "functions:build"]);
  if (result.code !== 0) {
    fail("Functions build failed. Fix the build before starting the emulator.");
  }
}

function snapshotCurrent(root, label) {
  const current = currentPath(root);
  if (!existsSync(current) || !validateExport(current).valid) return null;
  const snapshot = createSnapshotFrom(current, root, "auto", label);
  rotateAutomaticSnapshots(root);
  return snapshot;
}

function restoreLatest(root, reason) {
  const latest = latestValidSnapshot(root);
  if (!latest) {
    log(`No valid snapshot is available to restore after ${reason}. Starting without import.`);
    return false;
  }
  const current = currentPath(root);
  if (existsSync(current) && hasExportData(current)) {
    const quarantined = quarantineDirectory(root, current, "replaced-current");
    log(`Moved the unusable current export to quarantine: ${quarantined}`);
  } else if (existsSync(current)) {
    rmSync(current, { recursive: true, force: true });
  }
  restoreSnapshotToCurrent(latest.path, root);
  log(`Restored the last valid snapshot (${latest.name}) into current/.`);
  return true;
}

async function start(args) {
  const fresh = args.includes("--fresh");
  const root = resolveRoot();

  const freeMb = assertFreeSpace(root, minimumFreeMb());
  log(`Data directory: ${root} (${freeMb.toFixed(0)} MB free)`);
  await assertNoPortConflicts(root);
  await buildFunctions();

  const current = currentPath(root);
  let importPath = null;

  if (fresh) {
    if (existsSync(current) && hasExportData(current)) {
      if (validateExport(current).valid) {
        const snapshot = snapshotCurrent(root, "pre-fresh");
        if (snapshot) log(`Preserved the existing export before --fresh: ${snapshot}`);
      } else {
        quarantineDirectory(root, current, "invalid-export");
        log("Quarantined the invalid current export before a fresh start.");
      }
    }
    log("Starting without --import (--fresh). State is exported on graceful shutdown.");
  } else if (existsSync(current) && hasExportData(current)) {
    const validation = validateExport(current);
    if (validation.valid) {
      const snapshot = snapshotCurrent(root, "prestart");
      if (snapshot) log(`Pre-start backup: ${snapshot}`);
      importPath = current;
      log(`Importing last valid export: ${describeExport(current)}`);
    } else {
      log(`Current export is invalid (${validation.reason}). Quarantining it.`);
      quarantineDirectory(root, current, "invalid-export");
      if (restoreLatest(root, "an invalid current export")) importPath = current;
    }
  } else {
    const latest = latestValidSnapshot(root);
    if (latest) {
      restoreSnapshotToCurrent(latest.path, root);
      importPath = current;
      log(`No current export; restored the newest snapshot (${latest.name}).`);
    } else {
      log("No export exists yet. This is a clean first-time start.");
    }
  }

  const emulatorArgs = ["emulators:start", "--project", DEMO_PROJECT_ID];
  if (importPath) emulatorArgs.push(`--import=${importPath}`);
  emulatorArgs.push(`--export-on-exit=${current}`);

  log(`Starting Firebase Emulator Suite for ${DEMO_PROJECT_ID} (export-on-exit enabled).`);
  log("Press Ctrl+C to stop. Wait for the export to finish before closing the terminal.");

  const child = spawn(process.execPath, [firebaseBin, ...emulatorArgs], {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, GCLOUD_PROJECT: DEMO_PROJECT_ID },
  });

  let shuttingDown = false;
  let forceTimer;

  const onSignal = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log("Shutdown requested. Exporting emulator data; this can take a few seconds...");
    // On Windows, console Ctrl+C is delivered to every process in the console
    // group, so the Firebase CLI receives it without an explicit kill. On other
    // platforms forward the signal. Never hard-kill immediately: that would
    // skip --export-on-exit.
    if (process.platform !== "win32") child.kill(signal);
    forceTimer = setTimeout(() => {
      log("The emulator did not exit in time; terminating without a new export.");
      child.kill("SIGKILL");
    }, 60_000);
    forceTimer.unref?.();
  };

  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  const exit = await new Promise((resolvePromise, rejectPromise) => {
    child.once("error", rejectPromise);
    child.once("exit", (code, signal) => resolvePromise({ code: code ?? 1, signal }));
  });

  if (forceTimer) clearTimeout(forceTimer);
  process.off("SIGINT", onSignal);
  process.off("SIGTERM", onSignal);

  const result = validateExport(current);
  if (result.valid) {
    log(`Export verified: ${describeExport(current)}`);
    const removed = rotateAutomaticSnapshots(root);
    if (removed.length > 0) log(`Rotated ${removed.length} old automatic snapshot(s).`);
    log("Persistent state is up to date. Safe to close the terminal.");
  } else {
    log(`Export failed or is incomplete (${result.reason}). Restoring the last known-good state.`);
    if (existsSync(current)) {
      const quarantined = quarantineDirectory(root, current, "failed-export");
      log(`Moved the failed export to quarantine: ${quarantined}`);
    }
    const restored = restoreLatest(root, "a failed export");
    if (!restored) {
      log(
        "No previous snapshot existed. Start again with `npm run firebase:emulators -- --fresh`.",
      );
    }
    process.exitCode = 1;
  }

  if (exit.signal && !shuttingDown) {
    log(`Emulator stopped by signal ${exit.signal}.`);
  }
  if (exit.code !== 0 && !shuttingDown) {
    log(`Emulator exited with code ${exit.code}.`);
    process.exitCode = exit.code;
  }
}

async function backup(args) {
  const root = resolveRoot();
  const labelIndex = args.indexOf("--label");
  const label = labelIndex >= 0 ? args[labelIndex + 1] : "";
  const protect = args.includes("--protect");

  if (!(await isPortOpen(4400))) {
    fail(
      "The emulator suite is not running (emulator hub port 4400 is closed). " +
        "Start it with `npm run firebase:emulators`, then run the backup.",
    );
  }

  assertFreeSpace(root, minimumFreeMb());
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const temporary = join(root, "snapshots", `.tmp-${stamp}`);
  mkdirSync(temporary, { recursive: true });

  log(`Exporting a snapshot from the running suite into ${temporary}...`);
  const result = await runFirebase([
    "emulators:export",
    temporary,
    "--project",
    DEMO_PROJECT_ID,
    "--force",
  ]);

  if (result.code !== 0) {
    moveToQuarantine(root, temporary, "failed-snapshot");
    fail("Snapshot export failed. The previous snapshots and current/ are unchanged.");
  }

  const validation = validateExport(temporary);
  if (!validation.valid) {
    moveToQuarantine(root, temporary, "invalid-snapshot");
    fail(`Snapshot export is invalid (${validation.reason}). Nothing was promoted.`);
  }

  const name = `${stamp}${label ? `-${sanitizeLabel(label)}` : ""}-manual`;
  const target = join(root, "snapshots", name);
  if (existsSync(target)) {
    moveToQuarantine(root, temporary, "duplicate-snapshot");
    fail(`Snapshot ${name} already exists. Nothing was overwritten.`);
  }

  renameSync(temporary, target);
  writeFileSync(
    join(target, "snapshot.json"),
    `${JSON.stringify(
      {
        projectId: DEMO_PROJECT_ID,
        kind: "manual",
        protected: true,
        promoted: protect,
        createdAt: new Date().toISOString(),
        label,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  // Keep current/ aligned so a restart after an abrupt shutdown imports the
  // freshly captured state rather than an older export.
  copySnapshotToCurrent(target, root);

  const removed = rotateAutomaticSnapshots(root);
  log(`Snapshot verified and saved: ${target}`);
  if (removed.length > 0) log(`Rotated ${removed.length} old automatic snapshot(s).`);
  log("Manual snapshots are never removed by automatic rotation.");
}

function sanitizeLabel(label) {
  return (
    label
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "manual"
  );
}

function moveToQuarantine(root, path, reason) {
  if (!existsSync(path)) return;
  try {
    const target = quarantineDirectory(root, path, reason);
    log(`Moved ${path} to ${target} (nothing deleted).`);
  } catch {
    log(`Could not quarantine ${path}; it was left in place.`);
  }
}

async function restore(args) {
  const root = resolveRoot();
  const nameIndex = args.indexOf("--snapshot");
  const requestedName = nameIndex >= 0 ? args[nameIndex + 1] : null;
  const snapshot = requestedName
    ? listSnapshots(root).find((entry) => entry.name === requestedName)
    : latestValidSnapshot(root);

  if (!snapshot) {
    fail(
      requestedName
        ? `Snapshot "${requestedName}" was not found.`
        : "No snapshot exists to restore.",
    );
  }
  const validation = validateExport(snapshot.path);
  if (!validation.valid) {
    fail(`Snapshot ${snapshot.name} is invalid (${validation.reason}). Nothing was restored.`);
  }

  const current = currentPath(root);
  if (existsSync(current) && hasExportData(current) && validateExport(current).valid) {
    const backup = snapshotCurrent(root, "pre-restore");
    if (backup) log(`Preserved current/ as ${backup}.`);
  } else if (existsSync(current) && hasExportData(current)) {
    moveToQuarantine(root, current, "invalid-before-restore");
  }

  mkdirSync(dirname(current), { recursive: true });
  if (existsSync(current)) rmSync(current, { recursive: true, force: true });
  restoreSnapshotToCurrent(snapshot.path, root);
  log(`Restored ${snapshot.name} into current/. The next start imports it.`);
}

async function doctor() {
  let root;
  try {
    root = resolveRoot();
  } catch (error) {
    console.log(`[doctor] Persistence configuration: ERROR — ${error.message}`);
    console.log("[doctor] Verdict: persistence is not usable until this is corrected.");
    process.exitCode = 1;
    return;
  }

  const open = await findOpenPorts();
  const expected = DEFAULT_EMULATOR_PORTS;
  const running = open.length === expected.length;
  const partial = open.length > 0 && !running;

  console.log(`[doctor] Project lock: ${DEMO_PROJECT_ID} (emulator only)`);
  console.log(`[doctor] Data directory: ${root}`);
  console.log(`[doctor] Free space: ${freeMegabytes(root).toFixed(0)} MB`);

  const current = currentPath(root);
  if (!hasExportData(current)) {
    console.log("[doctor] Current export: none (clean first-time start)");
  } else {
    console.log(`[doctor] Current export: ${describeExport(current)}`);
  }

  const snapshots = listSnapshots(root);
  const automatic = snapshots.filter((entry) => entry.kind === "auto");
  const manual = snapshots.filter((entry) => entry.kind !== "auto");
  console.log(
    `[doctor] Snapshots: ${snapshots.length} total (${automatic.length} automatic, ${manual.length} manual/protected)`,
  );
  const invalidSnapshots = snapshots
    .map((entry) => ({ entry, validation: validateExport(entry.path) }))
    .filter(({ validation }) => !validation.valid);
  if (invalidSnapshots.length > 0) {
    console.log(`[doctor] Corrupt snapshots: ${invalidSnapshots.length} (skipped, never deleted)`);
    for (const { entry, validation } of invalidSnapshots) {
      console.log(`[doctor]  - ${entry.name}: ${validation.reason}`);
    }
  }
  const newest = latestValidSnapshot(root);
  console.log(`[doctor] Newest valid snapshot: ${newest ? newest.name : "none"}`);

  console.log(
    `[doctor] Emulator ports: ${open.length === 0 ? "none open (suite stopped)" : describePortOccupants(open).join(", ")}`,
  );

  if (running) {
    const auth = await httpCheck("http://127.0.0.1:9099/");
    const firestore = await httpCheck("http://127.0.0.1:8080/");
    console.log(`[doctor] Auth emulator: ${auth ? "reachable" : "port open but not responding"}`);
    console.log(
      `[doctor] Firestore emulator: ${firestore ? "reachable" : "port open but not responding"}`,
    );
  } else {
    console.log("[doctor] Auth/Firestore emulator: not running");
  }

  const functions = functionsBuildStatus(repoRoot);
  if (!functions.ready) {
    console.log(`[doctor] Functions build: MISSING — ${functions.reason}`);
  } else if (functions.stale) {
    console.log("[doctor] Functions build: stale (source newer than functions/lib)");
  } else {
    console.log("[doctor] Functions build: present");
  }
  console.log(
    `[doctor] Functions emulator: ${open.includes(5001) ? "port 5001 open" : "not running"}`,
  );

  const problems = [];
  if (hasExportData(current) && !validateExport(current).valid) {
    problems.push("current export is invalid; the next start will quarantine it");
  }
  if (invalidSnapshots.length > 0) {
    problems.push(
      `${invalidSnapshots.length} snapshot(s) failed validation and will be skipped by restore`,
    );
  }
  if (partial) problems.push("only part of the emulator suite is running");
  if (!functions.ready) problems.push("Functions are not built");

  if (problems.length > 0) {
    console.log(`[doctor] Verdict: ATTENTION — ${problems.join("; ")}`);
    process.exitCode = 1;
  } else {
    console.log("[doctor] Verdict: ready.");
  }
}

async function httpCheck(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.ok || response.status < 500;
  } catch {
    return false;
  }
}

function usage() {
  console.log(
    [
      "Usage: node scripts/emulator-data.mjs <command>",
      "",
      "  start [--fresh]   Build Functions, import the last export, export on exit",
      "  backup            Export a timestamped snapshot (requires a running suite)",
      "  restore           Restore the newest snapshot (or --snapshot <name>)",
      "  doctor            Read-only persistence/port/Functions report",
      "",
      "Data directory: GYANICHACHA_EMULATOR_DATA_DIR or D:\\GyaniChacha\\emulator-data",
    ].join("\n"),
  );
}

const [command = "start", ...args] = process.argv.slice(2);

try {
  if (command === "start") await start(args);
  else if (command === "backup") await backup(args);
  else if (command === "restore") await restore(args);
  else if (command === "doctor" || command === "status") await doctor();
  else if (command === "help" || command === "--help" || command === "-h") usage();
  else {
    usage();
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`[emulators] ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
