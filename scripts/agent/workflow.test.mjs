import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { read, inspect, save } from "./recovery.mjs";
import { issues, shape, summary } from "./checks.mjs";
import { requestStop, supervise, location } from "./runner.mjs";
import { existsSync, mkdirSync } from "node:fs";
mkdirSync(".agent-local", { recursive: true });
const cli = (...args) =>
  spawnSync(process.execPath, ["scripts/agent.mjs", ...args], { encoding: "utf8" });
test("matching live block and synthetic stale edits", () => {
  const records = ["ACTIVE_TASK", "CHECKPOINT", "RESUME", "TEST_PROGRESS"].map((n) =>
    read("docs/" + n + ".md"),
  );
  const { id } = inspect(records);
  for (const [a, b] of [
    [id, "DEV-20010101T000000Z"],
    ["Next ·", "Next · stale "],
  ]) {
    const changed = records.slice();
    changed[2] = changed[2].replace(a, b);
    assert.throws(() => inspect(changed), /disagree/);
  }
  assert.throws(() => inspect(records, "0".repeat(40)), /HEAD/);
});
test("stale writer cannot overwrite active records or leave a lock", () => {
  const id = inspect().id;
  assert.throws(() => save({ previous: "stale" }), /Stale writer/);
  assert.equal(inspect().id, id);
  assert.equal(existsSync(".agent-local/save.lock"), false);
});
test("redacted findings and bounded failed-test summary", () => {
  const fake = "ghp_" + "Q".repeat(40);
  const result = issues("example\n" + fake);
  assert.deepEqual(result, ["2 access token"]);
  const text = summary(
    "FAIL " + fake + "\n ❯ tests/demo.test.ts:11:2\n Tests  1 failed | 4 passed (5)",
  );
  assert(!text.includes(fake));
  assert.match(text, /1 failed/);
  assert.match(text, /11:2/);
  assert.notDeepEqual(shape({ a: ["x"] }), shape({ a: [false] }));
});
test("unit selector rejects other suites, flags and traversal", () => {
  for (const arg of [
    "tests/firebase/foo.test.ts",
    "--watch",
    "../tests/config/tutor.test.ts",
    "tests/config/tutor.test.ts;echo",
  ]) {
    assert.equal(cli("test", arg).status, 2);
  }
  assert.throws(() => requestStop("12345"));
});
test("only supervised child is stopped, stale request refused", async () => {
  const id = await supervise(["-e", "setTimeout(()=>{},6000)"], requestStop);
  assert.equal(existsSync(location(id) + ".running"), false);
  assert.notEqual(JSON.parse(read(location(id) + ".json")).code, 0);
  assert.throws(() => requestStop(id));
});
test("six skill descriptors and hook lifecycle with synthetic input", () => {
  const hooks = JSON.parse(read(".codex/hooks.json")).hooks;
  assert.deepEqual(Object.keys(hooks).sort(), [
    "Interrupt",
    "PreCompact",
    "PreToolUse",
    "SessionEnd",
    "SessionStart",
    "Stop",
  ]);
  const { id } = inspect();
  for (const name of [
    "phase-development",
    "firebase-engineering",
    "frontend-design",
    "security-audit",
    "testing-automation",
    "release-checkpoint",
  ]) {
    const lines = read(".agents/skills/" + name + "/SKILL.md").split("\n");
    assert.equal(lines[1], "name: " + name);
    assert.match(lines[2], /^description: .{20,160}$/);
  }
  const run = (event, command = "git status") =>
    execFileSync(process.execPath, ["scripts/agent/hook.mjs"], {
      encoding: "utf8",
      input: JSON.stringify({
        hook_event_name: event,
        tool_input: { command },
        prompt: "PRIVATE_FIXTURE",
      }),
    });
  assert.equal(run("PreToolUse"), "");
  assert.match(run("PreToolUse", "git push origin main"), /systemMessage/);
  for (const e of Object.keys(hooks).filter((k) => k !== "PreToolUse")) {
    const out = run(e);
    if (e === "SessionStart") assert.match(out, /additionalContext/);
    if (e === "PreCompact") assert.match(out, /systemMessage/);
    const raw = read(".agent-local/last-" + e + ".json");
    assert.equal(JSON.parse(raw).checkpoint, id);
    assert(!raw.includes("PRIVATE_FIXTURE"));
  }
  assert.equal(inspect().id, id);
});
