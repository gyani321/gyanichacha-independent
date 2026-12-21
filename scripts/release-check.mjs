// Manual, local-only release lane. No cloud credentials or deployment step.
import { spawnSync } from "node:child_process";
import { openSync, closeSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const checks = {
  parity: ["scripts/agent.mjs", "parity"],
  links: ["scripts/agent.mjs", "links"],
  secrets: ["scripts/agent.mjs", "secrets"],
  lint: ["node_modules/eslint/bin/eslint.js", "."],
  types: ["node_modules/typescript/bin/tsc", "--noEmit"],
  handlers: ["functions/node_modules/typescript/bin/tsc", "--noEmit", "-p", "functions"],
  unit: ["node_modules/vitest/vitest.mjs", "run", "--maxWorkers=1", "--no-file-parallelism"],
  build: ["scripts/phase83-verify.mjs", "build"],
  preflight: ["scripts/preflight-test.mjs"],
};
mkdirSync(".agent-local", { recursive: true });
for (const [name, args] of Object.entries(checks)) {
  if (process.argv.includes("--quick") && !["links", "parity", "secrets"].includes(name)) continue;
  const path = ".agent-local/release-" + name + "-" + Date.now() + ".log";
  const fd = openSync(path, "wx");
  try {
    const r = spawnSync(process.execPath, args, { stdio: ["ignore", fd, fd], windowsHide: true });
    console.log(r.status === 0 ? "PASS" : "FAIL", name, path);
    if (r.status !== 0) {
      process.exitCode = 1;
      break;
    }
  } finally {
    closeSync(fd);
  }
}
