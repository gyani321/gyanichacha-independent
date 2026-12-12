/**
 * Preflight for isolated emulator tests (Phase 5B.1B).
 *
 * `test:firebase` starts its own in-memory suite and must never attach to the
 * owner's persistent dev suite. Both use the same ports, so refuse to run when
 * any of them is occupied instead of silently reusing or failing mid-suite.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_EMULATOR_PORTS,
  describePortOccupants,
  findOpenPorts,
  resolveRepoRoot,
} from "./lib/emulator-data.mjs";

const repoRoot = resolveRepoRoot();

function configuredPorts() {
  const configPath = join(repoRoot, "firebase.json");
  if (!existsSync(configPath)) return DEFAULT_EMULATOR_PORTS;

  try {
    const config = JSON.parse(readFileSync(configPath, "utf8"));
    const emulators = config.emulators ?? {};
    const ports = [
      emulators.ui?.port,
      emulators.firestore?.port,
      emulators.auth?.port,
      emulators.storage?.port,
      emulators.functions?.port,
    ].filter((port) => Number.isInteger(port));
    // The emulator hub port is reserved by the CLI and not declared in config.
    return ports.length > 0 ? [...new Set([...ports, 4400])] : DEFAULT_EMULATOR_PORTS;
  } catch {
    return DEFAULT_EMULATOR_PORTS;
  }
}

const open = await findOpenPorts(configuredPorts());

if (open.length > 0) {
  console.error(
    [
      "",
      "[test:firebase] Refusing to start isolated tests: emulator ports are already in use.",
      `[test:firebase] Occupied: ${describePortOccupants(open).join(", ")}`,
      "[test:firebase] This is usually the persistent development suite.",
      "[test:firebase] Stop it with Ctrl+C (wait for the export), then re-run the tests.",
      "[test:firebase] Tests always use their own in-memory suite and never touch the persistent export.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

console.log("[test:firebase] Ports are free; starting an isolated in-memory emulator suite.");
