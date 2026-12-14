/**
 * Regenerates the callable list in docs/CLOUD_FUNCTIONS_INVENTORY.md from
 * functions/src/index.ts (Phase 5J). Run after adding/removing callables.
 *   node scripts/generate-functions-inventory.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = resolve(root, "functions/src/index.ts");
const docPath = resolve(root, "docs/CLOUD_FUNCTIONS_INVENTORY.md");

const source = readFileSync(indexPath, "utf8");
const groups = new Map();
const exportBlock = /export\s*\{([\s\S]*?)\}\s*from\s*"([^"]+)"/g;
let match;
while ((match = exportBlock.exec(source)) !== null) {
  const names = match[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .sort();
  const modulePath = match[2];
  groups.set(modulePath, [...(groups.get(modulePath) ?? []), ...names].sort());
}

const all = [...groups.values()].flat();
const lines = [
  `**Generated:** ${all.length} callable exports from \`functions/src/index.ts\` (run \`node scripts/generate-functions-inventory.mjs\`).`,
  "",
  ...[...groups.entries()].map(([modulePath, names]) => `- \`${modulePath}\` (${names.length}): ${names.map((n) => `\`${n}\``).join(", ")}`),
];
const block = ["<!-- GENERATED:FUNCTIONS:START -->", ...lines, "<!-- GENERATED:FUNCTIONS:END -->"].join("\n");

const doc = readFileSync(docPath, "utf8");
const start = doc.indexOf("<!-- GENERATED:FUNCTIONS:START -->");
const end = doc.indexOf("<!-- GENERATED:FUNCTIONS:END -->");
let next;
if (start === -1 || end === -1) {
  next = `${doc.trimEnd()}\n\n## Generated callable inventory (Phase 5J)\n\n${block}\n`;
} else {
  next = `${doc.slice(0, start)}${block}${doc.slice(end + "<!-- GENERATED:FUNCTIONS:END -->".length)}`;
}
writeFileSync(docPath, next);
console.log(`Inventory regenerated: ${all.length} callables across ${groups.size} modules.`);
