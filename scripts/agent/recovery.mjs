import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, renameSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
export const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
export const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 8000,
    maxBuffer: 8 * 1024 * 1024,
  }).trimEnd();
export const paths = () =>
  git("status", "--short", "--untracked-files=all").split("\n").filter(Boolean);
const names = ["ACTIVE_TASK", "CHECKPOINT", "RESUME", "TEST_PROGRESS"];
const files = names.map((n) => "docs/" + n + ".md");
const marker = "<!-- recovery -->";
const evidence = "<!-- evidence -->";
const header = /^([^\n]+) · ([A-Za-z0-9_-]+-\d{8}T\d+Z) · HEAD ([a-f0-9]{40,64}) · /m;
export function inspect(records = files.map(read), head = git("rev-parse", "HEAD")) {
  const blocks = records.map((s, i) => {
    if (i === 0) {
      if (!s.includes(marker)) throw Error("Missing specification boundary");
      s = s.slice(s.lastIndexOf(marker));
    }
    const match = header.exec(s);
    if (!match) throw Error("Missing header in " + names[i]);
    return s
      .slice(match.index)
      .split(/\n## Working paths|\n<!-- evidence -->/)[0]
      .trim();
  });
  if (new Set(blocks).size !== 1)
    throw Error("Recovery records disagree. Compare source, logs and timestamps.");
  const [, phase, id, saved] = header.exec(blocks[0]);
  if (
    !records[3].includes(evidence) ||
    !records[1].includes("## Working paths") ||
    !records[0].split(marker)[0].trim() ||
    !["Next", "Evidence", "Services", "Outstanding"].every((k) =>
      blocks[0].includes("\n" + k + " · "),
    ) ||
    !/^-(?: Complete| Pending| In progress| Blocked) · /m.test(blocks[0])
  )
    throw Error("Incomplete checkpoint");
  if (saved !== head) throw Error("HEAD moved since " + id + ". Reconcile before saving.");
  return { phase, id, head, block: blocks[0] };
}
// A save always needs explicit agent-supplied meaning. Hooks cannot invoke this path.
export function save(input) {
  const lock = ".agent-local/save.lock";
  writeFileSync(lock, "saving", { flag: "wx" });
  const temp = files.map((p) => p + "." + randomUUID() + ".tmp");
  try {
    const old = files.map(read);
    const prior = inspect(old, input.reconciledHead ?? git("rev-parse", "HEAD"));
    if (prior.id !== input.previous) throw Error("Stale writer");
    const valid = (s) => typeof s === "string" && s.trim() && !/[\r\n]/.test(s);
    for (const k of ["phase", "next", "result", "issues", "services", "decisions", "limits"])
      if (!valid(input[k])) throw Error("Missing single-line " + k);
    if (
      !Array.isArray(input.tasks) ||
      !input.tasks.length ||
      !input.tasks.every((t) => valid(t) && /^(Complete|In progress|Pending|Blocked) · .+/.test(t))
    )
      throw Error("Invalid checklist");
    if (!/^(PASS|FAIL|BLOCKED|NOT TESTED)\b/.test(input.result))
      throw Error("Specify actual verification status");
    const prevSpec = old[0].split(marker)[0].trimEnd();
    const spec = input.spec ?? prevSpec;
    if (typeof spec !== "string" || !spec.trim() || spec.includes(marker))
      throw Error("Invalid specification");
    if (spec !== prevSpec && (!input.archive || read(input.archive) !== old[0]))
      throw Error("Archive prior ACTIVE_TASK verbatim first");
    const id = "DEV-" + new Date().toISOString().replaceAll(/[-:.]/g, "");
    const changes = paths();
    const block =
      [
        input.phase +
          " · " +
          id +
          " · HEAD " +
          git("rev-parse", "HEAD") +
          " · " +
          (git("branch", "--show-current") || "detached") +
          " · " +
          changes.length +
          " working paths · staged " +
          git("diff", "--cached", "--name-only", "-z").split("\0").filter(Boolean).length,
        input.tasks.map((t) => "- " + t).join("\n"),
        "Next · " + input.next,
        "Evidence · " + input.result,
        "Outstanding · " + input.issues,
        "Services · " + input.services,
        "Decisions · " + input.decisions,
        "Restrictions · " + input.limits,
      ].join("\n\n") + "\n";
    let history = old[3].split(evidence).slice(1).join(evidence).trim();
    // Compact only a verified suffix already preserved under docs/archive.
    if (input.archiveEvidence) {
      const archive = input.archiveEvidence;
      if (!/^archive\/[a-zA-Z0-9_-]+\/TEST_PROGRESS\.md$/.test(archive))
        throw Error("Invalid evidence archive");
      const archived = read("docs/" + archive)
        .split(evidence)
        .slice(1)
        .join(evidence)
        .trim()
        .replaceAll("](../../", "](");
      if (!archived || !history.endsWith(archived)) throw Error("Evidence differs from archive");
      history =
        history.slice(0, -archived.length) + "[Prior verification evidence](" + archive + ")";
    }
    const updated = [
      spec + "\n\n" + marker + "\n\n## Working checklist\n\n" + block,
      "# Development checkpoint\n\n" +
        block +
        "\n## Working paths\n\n~~~text\n" +
        changes.join("\n") +
        "\n~~~\n",
      "# Resume\n\n" + block,
      "# Verification\n\n" +
        block +
        "\n" +
        evidence +
        "\n\n- " +
        id +
        " · " +
        input.result +
        "\n\n" +
        history +
        "\n",
    ];
    inspect(updated);
    temp.forEach((p, i) => writeFileSync(p, updated[i], { flag: "wx", flush: true }));
    if (files.some((p, i) => read(p) !== old[i])) throw Error("Concurrent edit");
    let count = 0;
    try {
      for (const p of temp) {
        renameSync(p, files[count]);
        count++;
      }
      if (inspect().id !== id) throw Error("Save verification failed");
    } catch (error) {
      for (let i = 0; i < count; i++)
        if (read(files[i]) === updated[i]) {
          writeFileSync(temp[i], old[i], { flag: "wx", flush: true });
          renameSync(temp[i], files[i]);
        }
      throw error;
    }
    return id;
  } finally {
    for (const p of temp) if (existsSync(p)) unlinkSync(p);
    unlinkSync(lock);
  }
}
