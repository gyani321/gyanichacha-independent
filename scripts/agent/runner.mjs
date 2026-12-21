import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, writeFileSync, unlinkSync, readFileSync, openSync, closeSync } from "node:fs";
import { summary } from "./checks.mjs";

const prefix = ".agent-local/";
export function location(id) {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))
    throw Error("Expected local run UUID");
  return prefix + id;
}
export function requestStop(id) {
  const path = location(id);
  if (!existsSync(path + ".running")) throw Error("No matching active local run");
  writeFileSync(path + ".stop", "requested", { flag: "wx" });
}
export function report(id) {
  const path = location(id);
  const result = JSON.parse(readFileSync(path + ".json", "utf8"));
  console.log(
    id,
    result.code === 0 ? "PASS" : "FAIL",
    result.ms + "ms",
    summary(readFileSync(path + ".log", "utf8")),
  );
  return result.code;
}
// Only the live parent can signal its own ChildProcess. Never trust a PID file.
export async function supervise(args, started = () => {}) {
  const id = randomUUID(),
    path = location(id);
  const fd = openSync(path + ".log", "wx", 0o600);
  const start = Date.now();
  const proc = spawn(process.execPath, args, {
    stdio: ["ignore", fd, fd],
    windowsHide: true,
    env: { ...process.env, NO_COLOR: "1" },
  });
  closeSync(fd);
  const stop = () => {
    if (proc.exitCode === null && !proc.killed) proc.kill("SIGTERM");
  };
  const finished = new Promise((resolve, reject) => {
    proc.once("error", reject);
    proc.once("close", (code) => resolve(code ?? 1));
  });
  const watch = setInterval(() => {
    if (existsSync(path + ".stop")) stop();
  }, 400);
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    writeFileSync(path + ".running", String(proc.pid), { flag: "wx" });
    started(id);
    const code = await finished;
    writeFileSync(path + ".json", JSON.stringify({ code, ms: Date.now() - start }), { flag: "wx" });
    return id;
  } finally {
    stop();
    clearInterval(watch);
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    for (const suffix of [".running", ".stop"])
      if (existsSync(path + suffix)) unlinkSync(path + suffix);
  }
}
