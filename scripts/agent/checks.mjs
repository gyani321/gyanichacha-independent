import { existsSync, lstatSync, readFileSync } from "node:fs";
import { resolve, dirname, relative, isAbsolute } from "node:path";
import { git, read } from "./recovery.mjs";
export function issues(text) {
  const patterns = [
    ["private key", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
    [
      "access token",
      /\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{40,}|sk-(?:proj-)?[\w-]{32,}|AKIA[A-Z0-9]{16}|AIza[\w-]{35})\b/,
    ],
    [
      "credential literal",
      /(?:api[_-]?key|client[_-]?secret|access[_-]?token|password|authorization)["']?\s*[:=]\s*["'](?:Bearer )?[a-z0-9_.+=/-]{20,}["']/i,
    ],
    ["URL credentials", /https?:\/\/[^/\s:@]+:[^/\s@]+@/i],
  ];
  const findings = [];
  text.split("\n").forEach((line, i) => {
    for (const [kind, re] of patterns) if (re.test(line)) findings.push(i + 1 + " " + kind);
  });
  return findings;
}
export const inventory = () =>
  git("ls-files", "--cached", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);
export function scan() {
  const failures = [];
  let checked = 0,
    skipped = 0;
  for (const path of inventory()) {
    if (!existsSync(path)) continue;
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size > 2_000_000) {
      skipped++;
      continue;
    }
    const body = readFileSync(path);
    if (body.includes(0)) {
      skipped++;
      continue;
    }
    checked++;
    if (
      /(^|\/)(\.env(?:\..+)?|.*service-account.*\.json|.*\.(?:p12|pem))$/i.test(path) &&
      !path.endsWith(".example")
    )
      failures.push(path + " sensitive filename");
    for (const finding of issues(body.toString("utf8"))) failures.push(path + ":" + finding);
  }
  return { label: checked + " text files, " + skipped + " skipped", failures };
}
export function links() {
  let checked = 0;
  const failures = [];
  for (const path of inventory().filter(
    (p) => p.endsWith(".md") && existsSync(p) && lstatSync(p).isFile(),
  )) {
    let fence = "";
    read(path)
      .split("\n")
      .forEach((line, i) => {
        const match = line.match(/^\s*([\x60~]{3,})/);
        if (match) {
          if (!fence) fence = match[1][0];
          else if (match[1][0] === fence) fence = "";
          return;
        }
        if (fence) return;
        for (const m of line
          .replace(/\x60[^\x60]*\x60/g, "")
          .matchAll(/\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g)) {
          const raw = (m[1] ?? m[2]).split(/[?#]/)[0];
          if (!raw || /^(?:[a-z][\w+.-]*:|\/)/i.test(raw)) continue;
          checked++;
          try {
            const dest = resolve(dirname(path), decodeURIComponent(raw));
            const rel = relative(process.cwd(), dest);
            if (rel.startsWith("..") || isAbsolute(rel) || !existsSync(dest))
              failures.push(path + ":" + (i + 1));
          } catch {
            failures.push(path + ":" + (i + 1));
          }
        }
      });
  }
  return { label: checked + " local Markdown file links", failures };
}
export function shape(value, path = "", out = []) {
  if (Array.isArray(value)) {
    out.push(path + "#array:" + value.length);
    value.forEach((v, i) => shape(v, path + "[" + i + "]", out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) shape(v, path ? path + "." + k : k, out);
  } else out.push(path + ":" + (value === null ? "null" : typeof value));
  return out;
}
export function parity() {
  const [a, b] = ["en", "hi"].map((l) => shape(JSON.parse(read("messages/" + l + ".json"))));
  return {
    label: a.length + " English and " + b.length + " Hindi entries",
    failures: Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
      a[i] === b[i] ? null : "entry " + (i + 1) + " " + (a[i] ?? "-") + " / " + (b[i] ?? "-"),
    ).filter(Boolean),
  };
}
export function summary(log) {
  const lines = log.replace(/\x1b\[[0-9;]*m/g, "").split(/\r?\n/);
  // Never echo test bodies, addresses, auth links, stack messages or expected/actual values.
  const result = [];
  for (const line of lines) {
    const tally = line.match(
      /^\s*(Tests|Test Files)\s+((?:\d+ (?:passed|failed|skipped|todo)(?:\s*\|\s*)?)+)/,
    );
    if (tally) result.push(tally[1] + " " + tally[2].trim());
    const loc = line.match(
      /\b(?:tests|src|functions\/src)\/[\w/.-]+\.(?:m?ts|tsx|mjs):\d+(?::\d+)?/,
    );
    if (loc && /^\s*(?:❯|at|FAIL)/.test(line)) result.push(loc[0]);
  }
  return [...new Set(result)].slice(-6).join(" · ") || "No matching counts or locations";
}
