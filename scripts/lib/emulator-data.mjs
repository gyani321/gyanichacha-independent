/**
 * Shared helpers for the persistent emulator workflow (Phase 5B.1B).
 *
 * The emulator export is the only source of truth for local development data.
 * Everything here is deliberately conservative: an invalid or partial export is
 * moved to `quarantine/`, never deleted, and a failed export must not destroy
 * the last valid snapshot.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { createConnection } from "node:net";

export const DEMO_PROJECT_ID = "demo-gyanichacha";
export const CLOUD_PROJECT_ID = "gyanichacha-913e9";
export const DEFAULT_EMULATOR_PORTS = Object.freeze([4000, 4400, 8080, 9099, 9199, 5001]);
export const DEFAULT_MIN_FREE_MB = 2048;
export const MAX_AUTOMATIC_SNAPSHOTS = 5;

export class EmulatorDataError extends Error {
  constructor(message) {
    super(message);
    this.name = "EmulatorDataError";
  }
}

export function parseEnvFile(path) {
  const values = {};
  if (!existsSync(path)) return values;

  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }

  return values;
}

function isInside(parent, child) {
  const rel = relative(parent, child);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

export function resolveRepoRoot(start = process.cwd()) {
  let current = resolve(start);
  for (let depth = 0; depth < 8; depth += 1) {
    if (existsSync(join(current, "firebase.json"))) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return resolve(start);
}

/**
 * Data lives outside Git by default. `GYANICHACHA_EMULATOR_DATA_DIR` in the
 * process environment or `.env.local` overrides the platform default.
 */
export function resolveDataRoot(repoRoot = resolveRepoRoot()) {
  const fileEnv = parseEnvFile(join(repoRoot, ".env.local"));
  const configured =
    process.env.GYANICHACHA_EMULATOR_DATA_DIR ?? fileEnv.GYANICHACHA_EMULATOR_DATA_DIR ?? "";

  const defaultRoot =
    process.platform === "win32"
      ? "D:\\GyaniChacha\\emulator-data"
      : join(homedir(), ".gyanichacha", "emulator-data");

  const root = resolve(configured.trim() || defaultRoot);

  if (isInside(repoRoot, root)) {
    throw new EmulatorDataError(
      `Refusing to store emulator data inside the Git working tree (${root}). ` +
        "Set GYANICHACHA_EMULATOR_DATA_DIR to an external directory.",
    );
  }

  return root;
}

export function assertDemoProjectEnvironment(repoRoot = resolveRepoRoot()) {
  const fileEnv = parseEnvFile(join(repoRoot, ".env.local"));
  const merged = { ...fileEnv, ...process.env };
  const cloudFlag =
    merged.NEXT_PUBLIC_FIREBASE_CLOUD_DEV === "true" || merged.FIREBASE_CLOUD_DEV === "true";
  const projectId =
    merged.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    merged.FIREBASE_ADMIN_PROJECT_ID ??
    merged.GCLOUD_PROJECT;

  if (cloudFlag) {
    throw new EmulatorDataError(
      "Refusing emulator operations in cloud-dev mode. Only demo-gyanichacha is allowed.",
    );
  }
  if (projectId && projectId !== DEMO_PROJECT_ID && projectId !== CLOUD_PROJECT_ID) {
    throw new EmulatorDataError(
      `Refusing emulator operations for project "${projectId}". Only "${DEMO_PROJECT_ID}" is allowed.`,
    );
  }
  if (projectId === CLOUD_PROJECT_ID) {
    throw new EmulatorDataError(
      `Refusing emulator operations for the live project "${CLOUD_PROJECT_ID}".`,
    );
  }
}

export function ensureLayout(root) {
  for (const name of ["current", "snapshots", "quarantine"]) {
    mkdirSync(join(root, name), { recursive: true });
  }
}

export function currentPath(root) {
  return join(root, "current");
}

function ensureAncestorExists(path) {
  let current = resolve(path);
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return current;
}

export function freeMegabytes(path) {
  const existing = ensureAncestorExists(path);
  const stats = statfsSync(existing);
  return (stats.bsize * stats.bavail) / (1024 * 1024);
}

export function assertFreeSpace(path, minimumMegabytes = DEFAULT_MIN_FREE_MB) {
  const freeMb = freeMegabytes(path);
  if (freeMb < minimumMegabytes) {
    throw new EmulatorDataError(
      `Not enough free disk space at ${path}: ${freeMb.toFixed(0)} MB available, ` +
        `${minimumMegabytes} MB required. Free space before starting the emulator.`,
    );
  }
  return freeMb;
}

function withTimeout(promise, milliseconds) {
  return new Promise((resolvePromise) => {
    const timer = setTimeout(() => resolvePromise(false), milliseconds);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolvePromise(value);
      },
      () => {
        clearTimeout(timer);
        resolvePromise(false);
      },
    );
  });
}

export async function isPortOpen(port, host = "127.0.0.1") {
  return withTimeout(
    new Promise((resolvePromise) => {
      const socket = createConnection({ port, host });
      const finish = (open) => {
        socket.destroy();
        resolvePromise(open);
      };
      socket.once("connect", () => finish(true));
      socket.once("error", () => finish(false));
    }),
    600,
  );
}

export async function findOpenPorts(ports = DEFAULT_EMULATOR_PORTS) {
  const results = await Promise.all(
    ports.map(async (port) => ({ port, open: await isPortOpen(port) })),
  );
  return results.filter((entry) => entry.open).map((entry) => entry.port);
}

function portOwnersWindows(ports) {
  const owners = new Map();
  if (process.platform !== "win32") return owners;

  try {
    const output = execFileSync("netstat", ["-ano", "-p", "tcp"], {
      encoding: "utf8",
      windowsHide: true,
    });
    for (const line of output.split(/\r?\n/)) {
      const match = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/i);
      if (!match) continue;
      const port = Number(match[1]);
      if (ports.includes(port)) owners.set(port, Number(match[2]));
    }
  } catch {
    // Diagnostics are best-effort; port detection already failed safely.
  }

  return owners;
}

export function describePortOccupants(ports) {
  const owners = portOwnersWindows(ports);
  return ports.map((port) => {
    const pid = owners.get(port);
    return pid ? `${port} (PID ${pid})` : String(port);
  });
}

export function hasExportData(directory) {
  if (!existsSync(directory)) return false;
  try {
    return readdirSync(directory).length > 0;
  } catch {
    return false;
  }
}

const EXPORT_SERVICES = ["firestore", "auth", "storage"];

export function validateExport(directory) {
  const metadataPath = join(directory, "firebase-export-metadata.json");
  if (!existsSync(metadataPath)) {
    return { valid: false, reason: "missing firebase-export-metadata.json" };
  }

  let metadata;
  try {
    metadata = JSON.parse(readFileSync(metadataPath, "utf8"));
  } catch {
    return { valid: false, reason: "firebase-export-metadata.json is not valid JSON" };
  }

  if (!metadata || typeof metadata !== "object" || !metadata.version) {
    return { valid: false, reason: "export metadata has no version" };
  }

  const presentServices = EXPORT_SERVICES.filter((service) => metadata[service]);
  if (presentServices.length === 0) {
    return { valid: false, reason: "export metadata lists no auth, firestore or storage data" };
  }

  for (const service of presentServices) {
    const entry = metadata[service];
    if (!entry || typeof entry.path !== "string") {
      return { valid: false, reason: `${service} export has no path` };
    }
    const serviceDir = join(directory, entry.path);
    if (!existsSync(serviceDir) || !statSync(serviceDir).isDirectory()) {
      return { valid: false, reason: `${service} export directory is missing` };
    }
    if (entry.metadata_file) {
      const metadataFile = join(directory, entry.metadata_file);
      if (!existsSync(metadataFile)) {
        return { valid: false, reason: `${service} export metadata file is missing` };
      }
    }
  }

  if (!metadata.auth) {
    return { valid: false, reason: "export has no Auth accounts (admin recovery would fail)" };
  }

  return { valid: true, services: presentServices, metadata };
}

export function describeExport(directory) {
  const result = validateExport(directory);
  if (!result.valid) return `invalid (${result.reason})`;
  return `valid (${result.services.join(", ")})`;
}

function timestamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-");
}

export function createSnapshotFrom(sourceDir, root, kind = "auto", label = "") {
  const name = `${timestamp()}${label ? `-${label}` : ""}-${kind}`;
  const target = join(root, "snapshots", name);
  mkdirSync(target, { recursive: true });
  cpSync(sourceDir, target, { recursive: true, force: true });
  writeFileSync(
    join(target, "snapshot.json"),
    `${JSON.stringify(
      {
        projectId: DEMO_PROJECT_ID,
        kind,
        protected: kind !== "auto",
        createdAt: new Date().toISOString(),
        label,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  return target;
}

export function listSnapshots(root) {
  const dir = join(root, "snapshots");
  if (!existsSync(dir)) return [];

  const entries = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) continue;
    let meta = {};
    try {
      meta = JSON.parse(readFileSync(join(path, "snapshot.json"), "utf8"));
    } catch {
      // A snapshot without metadata is treated as protected so rotation never
      // removes something an operator created manually.
      meta = { kind: "unknown", protected: true };
    }
    entries.push({ name, path, kind: meta.kind ?? "unknown", meta });
  }

  return entries.sort((left, right) => right.name.localeCompare(left.name));
}

export function latestValidSnapshot(root) {
  return listSnapshots(root).find((snapshot) => validateExport(snapshot.path).valid) ?? null;
}

/**
 * Rotates only automatic snapshots. Manual/protected/quarantined backups are
 * never deleted.
 */
export function rotateAutomaticSnapshots(root, keep = MAX_AUTOMATIC_SNAPSHOTS) {
  const automatic = listSnapshots(root).filter(
    (snapshot) => snapshot.kind === "auto" && snapshot.meta.protected !== true,
  );
  const removed = [];
  for (const snapshot of automatic.slice(keep)) {
    rmSync(snapshot.path, { recursive: true, force: true });
    removed.push(snapshot.name);
  }
  return removed;
}

export function quarantineDirectory(root, directory, reason) {
  const target = join(root, "quarantine", `${timestamp()}-${reason}`);
  renameSync(directory, target);
  return target;
}

export function restoreSnapshotToCurrent(snapshotPath, root) {
  const destination = currentPath(root);
  if (existsSync(destination)) {
    throw new EmulatorDataError(
      `Refusing to overwrite ${destination} during restore. Quarantine or move it first.`,
    );
  }
  const temporary = join(root, `.restore-${timestamp()}`);
  cpSync(snapshotPath, temporary, { recursive: true, force: true });
  rmSync(join(temporary, "snapshot.json"), { force: true });
  renameSync(temporary, destination);
  return destination;
}

export function copySnapshotToCurrent(snapshotPath, root) {
  const destination = currentPath(root);
  mkdirSync(destination, { recursive: true });
  cpSync(snapshotPath, destination, { recursive: true, force: true });
  rmSync(join(destination, "snapshot.json"), { force: true });
  return destination;
}

export function newestSourceMtime(directory) {
  let newest = 0;
  if (!existsSync(directory)) return newest;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      newest = Math.max(newest, newestSourceMtime(path));
    } else if (entry.isFile() && (entry.name.endsWith(".ts") || entry.name.endsWith(".js"))) {
      newest = Math.max(newest, statSync(path).mtimeMs);
    }
  }
  return newest;
}

export function functionsBuildStatus(repoRoot) {
  const entry = join(repoRoot, "functions", "lib", "index.js");
  if (!existsSync(entry))
    return { ready: false, stale: false, reason: "functions/lib/index.js is missing" };

  const builtAt = statSync(entry).mtimeMs;
  const sourceAt = newestSourceMtime(join(repoRoot, "functions", "src"));
  if (sourceAt > builtAt + 1000) {
    return { ready: true, stale: true, builtAt, sourceAt };
  }
  return { ready: true, stale: false, builtAt, sourceAt };
}

export function copyFileInto(source, target) {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}

export function pathFromRoot(root, ...parts) {
  return join(root, ...parts);
}
