// Offline comparison of the same data with broad vs bounded presentation.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspect, read } from "./recovery.mjs";
import { shape, summary } from "./checks.mjs";
import assert from "node:assert/strict";
const script = fileURLToPath(import.meta.url);
const cases = {
  permission(compact) {
    const src = read("functions/src/modules/reporting/admin.ts");
    const match = src
      .split("\n")
      .find((l) => l.includes("if (!isSuperAdmin(caller)) throw permissionDenied()"));
    assert(match);
    return compact ? match.trim() : src;
  },
  parity(compact) {
    const en = shape(JSON.parse(read("messages/en.json")));
    const hi = shape(JSON.parse(read("messages/hi.json")));
    assert.deepEqual(hi, en);
    return (compact ? "" : JSON.stringify([en, hi]) + "\n") + "Matching entries " + en.length;
  },
  failure(compact) {
    const log =
      Array.from({ length: 16 }, (_, i) => "PASS synthetic case " + i).join("\n") +
      "\nFAIL synthetic example\n ❯ tests/example.test.ts:14:7\n Tests  1 failed | 16 passed (17)";
    const concise = summary(log);
    assert.match(concise, /example.test.ts:14:7/);
    assert.match(concise, /1 failed/);
    return compact ? concise : log;
  },
  checkpoint(compact) {
    const records = ["ACTIVE_TASK", "CHECKPOINT", "RESUME", "TEST_PROGRESS"].map((n) =>
      read("docs/" + n + ".md"),
    );
    const { id, phase } = inspect(records);
    return compact ? phase + " · " + id : records.join("\n");
  },
  command(compact) {
    const source = read("docs/PHASE_10_REPORT.md");
    const command = "node scripts/phase83-verify.mjs reporting";
    assert(source.includes(command));
    return compact ? command : source;
  },
};
const [, , key, mode] = process.argv;
if (key) {
  assert(Object.hasOwn(cases, key));
  process.stdout.write(cases[key](mode === "compact"));
} else {
  for (const name of Object.keys(cases)) {
    const samples = [];
    for (const style of ["broad", "compact"]) {
      const start = performance.now();
      const output = execFileSync(process.execPath, [script, name, style], {
        windowsHide: true,
        timeout: 10000,
      });
      samples.push({
        bytes: output.byteLength,
        ms: +(performance.now() - start).toFixed(1),
        body: output.toString(),
      });
    }
    assert(
      samples[1].body
        .split(" · ")
        .every((token) => samples[0].body.replace(/\s+/g, " ").includes(token)),
    );
    console.log(name, ...samples.flatMap(({ bytes, ms }) => [bytes, ms]), "PASS");
  }
}
