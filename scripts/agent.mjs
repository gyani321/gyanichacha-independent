import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync, lstatSync, existsSync, readdirSync } from "node:fs";
import { git, inspect, paths, read, save } from "./agent/recovery.mjs";
import { inventory, links, scan, parity } from "./agent/checks.mjs";
import { supervise, report, requestStop } from "./agent/runner.mjs";
import {
  findOpenPorts,
  describePortOccupants,
  DEFAULT_EMULATOR_PORTS,
} from "./lib/emulator-data.mjs";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const [command, arg] = process.argv.slice(2);
const dir = ".agent-local";
const plan = [
  "Catalog → parity or test tests/i18n/messages.test.ts",
  "Unit → test tests/config/reporting.test.ts (one explicit tests/**/*.test.ts outside firebase)",
  "App → npm run lint, npm run typecheck, npm test -- --maxWorkers=1 --no-file-parallelism",
  "Demo → node scripts/phase83-verify.mjs <mode> · build once, then select:",
  "reporting = Phase 10 API and browser · regression = 7.3/8.1/8.2 and Firebase including rules",
  "workflow = 8.3 API · browser = 8.3 UI · tutor = 9.1 plus rules unless TUTOR_ONLY=true",
  "See docs/PHASE_10_REPORT.md. Never overlap emulator suites.",
];
try {
  mkdirSync(dir, { recursive: true });
  if (lstatSync(dir).isSymbolicLink()) throw Error("Unsafe local directory");
  switch (command) {
    case "status": {
      const rows = paths(),
        counts = {};
      for (const row of rows) {
        const k = row.slice(0, 2).replaceAll(" ", ".");
        counts[k] = (counts[k] ?? 0) + 1;
      }
      const file = dir + "/status-" + Date.now() + ".txt";
      writeFileSync(file, rows.join("\n"), { flag: "wx" });
      console.log(
        git("branch", "--show-current") || "detached",
        git("rev-parse", "HEAD"),
        rows.length,
        "paths",
        counts,
        file,
      );
      break;
    }
    case "recovery": {
      const s = inspect();
      console.log(
        s.id,
        s.phase,
        s.block
          .split("\n")
          .find((v) => v.startsWith("Next ·"))
          ?.slice(0, 175),
      );
      break;
    }
    case "save": {
      if (!/^\.agent-local\/[\w-]+\.json$/.test(arg)) throw Error("Use .agent-local/update.json");
      console.log(save(JSON.parse(read(arg))));
      break;
    }
    case "links":
    case "parity":
    case "secrets": {
      const result = { links, parity, secrets: scan }[command]();
      const file = dir + "/" + command + "-" + Date.now() + ".txt";
      writeFileSync(file, result.failures.join("\n"), { flag: "wx" });
      console.log(result.label, "· findings", result.failures.length, file);
      for (const finding of result.failures.slice(0, 5)) console.log(finding.slice(0, 130));
      if (result.failures.length) process.exitCode = 1;
      break;
    }
    case "services": {
      const ports = [
        ...new Set([
          ...DEFAULT_EMULATOR_PORTS,
          ...Object.values(JSON.parse(read("firebase.json")).emulators)
            .map((v) => v.port)
            .filter(Number.isInteger),
          3000,
          3001,
          9150,
          4400,
        ]),
      ];
      const open = await findOpenPorts(ports);
      console.log(
        "Loopback",
        open.length ? describePortOccupants(open).join(", ") : "clear",
        ports.length,
        "ports checked",
      );
      const runs = readdirSync(dir).filter((v) => v.endsWith(".running"));
      if (runs.length) console.log("Run markers (may be stale)", runs.slice(0, 4).join(", "));
      if (open.length) process.exitCode = 1;
      break;
    }
    case "test": {
      if (
        !/^tests\/(?!firebase\/)[\w/-]+\.test\.ts$/.test(arg) ||
        !existsSync(arg) ||
        !lstatSync(arg).isFile() ||
        !inventory().includes(arg)
      )
        throw Error("Expected a repository unit test file");
      const id = await supervise(
        [
          "node_modules/vitest/vitest.mjs",
          "run",
          "--maxWorkers=1",
          "--no-file-parallelism",
          "--pool=threads",
          arg,
        ],
        (v) => console.log("Local run", v),
      );
      process.exitCode = report(id);
      break;
    }
    case "summary":
      process.exitCode = report(arg);
      break;
    case "cleanup":
      requestStop(arg);
      console.log("Stop requested from owning runner. Verify exit.");
      break;
    case "plan":
      console.log(plan.join("\n"));
      break;
    default:
      console.log("status recovery save links parity secrets services plan test summary cleanup");
      if (command) process.exitCode = 2;
  }
} catch (e) {
  console.error(
    e.code ??
      (e.constructor === Error && !e.message.includes("\n")
        ? e.message.slice(0, 140)
        : "Check arguments and local files"),
  );
  process.exitCode = 2;
}
