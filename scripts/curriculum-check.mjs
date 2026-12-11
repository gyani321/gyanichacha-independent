// Browser + CLI drive of Phase 5B curriculum management (emulator only).
// Usage: node scripts/curriculum-check.mjs [baseUrl] [outDir]
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5b";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const FN = "http://127.0.0.1:5001/demo-gyanichacha/us-central1";
const KEY = "demo-api-key";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stamp = Date.now();
const password = "correct-horse-9";
const superEmail = `curr.super.${stamp}@example.com`;
const editorEmail = `curr.editor.${stamp}@example.com`;
const boardCode = `test-board-${stamp}`;
const streamCode = `science-${stamp}`;
const subjectCode = `test-subject-${stamp}`;

await mkdir(outDir, { recursive: true });
const results = [];
function report(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function rest(path, body) {
  const res = await fetch(`${AUTH}/${path}?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function makeVerifiedUser(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", {
    email,
    password,
    returnSecureToken: true,
  });
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken: signed.idToken,
  });
  const listRes = await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`);
  if (listRes.ok) {
    const data = await listRes.json();
    const match = [...(data.oobCodes || [])].reverse().find((e) => e.email === email);
    if (match?.oobCode) {
      await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: match.oobCode });
    }
  }
  return rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  }).then((r) => r.idToken);
}

function runBootstrap(email, role) {
  return execFileSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", "admin:bootstrap", "--", "--email", email, "--role", role],
    { cwd: root, encoding: "utf8", timeout: 120000, shell: process.platform === "win32" },
  );
}

async function call(token, name, data) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${FN}/${name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ data }),
      });
      return { status: res.status, body: await res.json() };
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastError;
}

// Setup: super-admin + editor via bootstrap CLI
await makeVerifiedUser(superEmail);
runBootstrap(superEmail, "super-admin");
const editorToken = await makeVerifiedUser(editorEmail);
runBootstrap(editorEmail, "editor");
report("bootstrap super-admin + editor", true);

// Editor permission boundary via REST callable
const editorCreate = await call(editorToken, "createStream", {
  code: streamCode,
  nameEn: "Science Drive",
  nameHi: "विज्ञान ड्राइव",
  sortOrder: 1,
});
report(
  "editor can create stream (content.write)",
  editorCreate.status === 200,
  JSON.stringify(editorCreate.body).slice(0, 120),
);

// UI flow as super-admin
const browser = await chromium.launch({ executablePath: exe, headless: true });
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));
await page.goto(`${base}/en/admin/login`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1000);
await page.fill("#login-email", superEmail);
await page.fill("#login-password", password);
await page.click('button[type="submit"]');
await page.waitForTimeout(2500);

// Boards
await page.goto(`${base}/en/admin/boards`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.fill("#board-code", boardCode);
await page.fill("#board-short", "TBD");
await page.fill("#board-en", "Test Board Drive");
await page.fill("#board-hi", "परीक्षण बोर्ड ड्राइव");
await page.getByRole("button", { name: /Create board/i }).click();
await page
  .waitForFunction((code) => document.body.innerText.includes(code), boardCode, { timeout: 45000 })
  .catch(() => {});
let body = await page.locator("body").innerText();
report("board created via UI", body.includes(boardCode));
await page.screenshot({ path: `${outDir}/admin-boards-desktop.png`, fullPage: true });

// Subjects
await page.goto(`${base}/en/admin/subjects`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.fill("#subject-code", subjectCode);
await page.fill("#subject-en", "Test Subject Drive");
await page.fill("#subject-hi", "परीक्षण विषय ड्राइव");
await page.getByRole("button", { name: /Create subject/i }).click();
await page
  .waitForFunction((code) => document.body.innerText.includes(code), subjectCode, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report("subject created via UI", body.includes(subjectCode));

// Classes (grade config with stream)
await page.goto(`${base}/en/admin/classes`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.fill("#gc-board", boardCode);
await page.fill("#gc-grade", "11");
await page.getByRole("button", { name: /Create configuration/i }).click();
await page
  .waitForFunction((code) => document.body.innerText.includes(code.toUpperCase()), boardCode, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report(
  "grade config created via UI",
  body.includes(boardCode.toUpperCase()) || body.includes(boardCode),
  body.slice(0, 400).replace(/\s+/g, " "),
);
await page.screenshot({ path: `${outDir}/admin-classes-desktop.png`, fullPage: true });

// Curriculum relationship
await page.goto(`${base}/en/admin/curriculum`, { waitUntil: "domcontentloaded" });
await page
  .waitForFunction(() => document.body.innerText.includes("Test Subject Drive"), null, {
    timeout: 45000,
  })
  .catch(() => {});
await page.fill("#curr-board", boardCode);
await page.fill("#curr-grade", "11");
await page
  .selectOption('select[id="curr-stream"], select >> nth=0', { label: "Science Drive" })
  .catch(async () => {
    // Fallback: pick the stream select by its first option structure.
    const selects = page.locator("select");
    const count = await selects.count();
    for (let i = 0; i < count; i++) {
      const opts = await selects.nth(i).locator("option").allInnerTexts();
      if (opts.some((o) => o.includes("Science Drive"))) {
        await selects.nth(i).selectOption({ label: "Science Drive" });
        break;
      }
    }
  });
await page.fill("#curr-year", "2026-2027");
await page.fill("#curr-version", "1");
await page.fill("#curr-title-en", "Test Curriculum Drive");
await page.fill("#curr-title-hi", "परीक्षण पाठ्यक्रम ड्राइव");
// Subjects list is newest-first; the first matching label is this run's subject.
await page
  .locator("label", { hasText: "Test Subject Drive" })
  .first()
  .locator('input[type="checkbox"]')
  .check()
  .catch(async () => {
    await page
      .getByLabel(/Test Subject Drive/)
      .first()
      .check()
      .catch(() => {});
  });
await page.waitForTimeout(800);
const checkedCount = await page.evaluate(
  () => document.querySelectorAll('input[type="checkbox"]:checked').length,
);
console.log("checked boxes:", checkedCount);
await page.screenshot({ path: `${outDir}/admin-curriculum-form-debug.png`, fullPage: true });
await page.getByRole("button", { name: /Create curriculum/i }).click();
await page
  .waitForFunction(() => document.body.innerText.includes("Test Curriculum Drive"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report("curriculum created via UI", body.includes("Test Curriculum Drive"));
await page.screenshot({ path: `${outDir}/admin-curriculum-desktop.png`, fullPage: true });

// Mobile overflow on boards
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/en/admin/boards`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("admin boards mobile no overflow", overflow <= 0, `overflow=${overflow}px`);
await page.screenshot({ path: `${outDir}/admin-boards-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
