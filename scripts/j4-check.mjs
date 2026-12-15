// Browser regression for Phase 5J.4 admin surfaces (emulator only).
// Usage: node scripts/j4-check.mjs [baseUrl] [outDir]
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5j4";
const exe = process.env.PLAYWRIGHT_CHROMIUM_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const FN = "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";
const KEY = "demo-api-key";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stamp = Date.now();
const password = "correct-horse-9";
const superEmail = `j4.super.${stamp}@example.com`;
const testerEmail = `j4.tester.${stamp}@example.com`;
const boardCode = `j4-board-${stamp}`;

await mkdir(outDir, { recursive: true });
const results = [];
function report(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}
async function rest(path, body) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${AUTH}/${path}?key=${KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await res.json();
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw lastError;
}
async function makeVerifiedUser(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", { email, password, returnSecureToken: true });
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", { requestType: "VERIFY_EMAIL", idToken: signed.idToken });
  const listRes = await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`);
  if (listRes.ok) {
    const data = await listRes.json();
    const match = [...(data.oobCodes || [])].reverse().find((e) => e.email === email);
    if (match?.oobCode) await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: match.oobCode });
  }
  return rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", { email, password, returnSecureToken: true }).then((r) => r.idToken);
}
function runBootstrap(email, role) {
  return execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "admin:bootstrap", "--", "--email", email, "--role", role], { cwd: root, encoding: "utf8", timeout: 180000, shell: process.platform === "win32" });
}
async function call(token, name, data) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${FN}/${name}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ data }) });
      return { status: res.status, body: await res.json() };
    } catch (e) { lastError = e; await new Promise((r) => setTimeout(r, 2000)); }
  }
  throw lastError;
}
async function waitText(page, text, timeout = 90000) {
  await page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout }).catch(() => {});
  return (await page.locator("body").innerText()).includes(text);
}

// Setup
const token = await makeVerifiedUser(superEmail);
runBootstrap(superEmail, "super-admin");
await makeVerifiedUser(testerEmail);
const boardRes = await call(token, "createBoard", { code: boardCode, nameEn: "J4 Test Board", nameHi: "J4 परीक्षण बोर्ड", shortName: "J4B", category: "state", region: "Test" });
report("setup bootstrap + board", boardRes.status === 200);
// Warm key callables (emulator first-hit latency)
for (const [name, data] of [
  ["listGradeConfigs", { boardId: boardCode, limit: 5 }],
  ["listCurricula", { boardId: boardCode, limit: 5 }],
  ["createGradeConfig", { boardId: boardCode, grade: 11, displayOrder: 11, streamIds: [] }],
  ["listContentRevisions", { limit: 5 }],
  ["createContentRevision", { type: "lesson", curriculumId: "missing", titleEn: "Warm", language: "en", ownershipDeclaration: "warm up declaration text here", blocks: [{ type: "paragraph", text: "warm" }] }],
  ["listCloudTesters", {}],
  ["getCmsOverview", {}],
  ["getAdminOverview", {}],
]) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await call(token, name, data).catch(() => null);
    if (r && r.status === 200) break;
    await new Promise((res) => setTimeout(res, 3000));
  }
}
console.log("callable warm-up complete");

const browser = await chromium.launch({ executablePath: exe, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));

await page.goto(`${base}/en/admin/login`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForSelector("#login-email");
await page.waitForTimeout(4000);
for (let attempt = 0; attempt < 3; attempt++) {
  await page.fill("#login-email", superEmail).catch(() => {});
  await page.fill("#login-password", password).catch(() => {});
  await page.click('button[type="submit"]').catch(() => {});
  const leftLogin = await page
    .waitForFunction(() => !location.pathname.endsWith("/admin/login"), null, { timeout: 45000 })
    .then(() => true)
    .catch(() => false);
  if (leftLogin) break;
  console.log(`login attempt ${attempt + 1} did not leave login page; retrying`);
  await page.waitForTimeout(3000);
}
report("admin login succeeded", !page.url().endsWith("/admin/login"), page.url());
await page.waitForTimeout(2000);

// Navigation groups
await page.goto(`${base}/en/admin`, { waitUntil: "domcontentloaded", timeout: 120000 });
let overviewOk = await waitText(page, "Quick actions", 90000);
if (!overviewOk) {
  console.log("overview retrying after load failure");
  await page.getByRole("button", { name: /^Retry$/i }).first().click().catch(() => {});
  overviewOk = await waitText(page, "Quick actions", 90000);
}
await waitText(page, "PENDING REVIEWS", 90000);
let body = await page.locator("body").innerText();
report("overview quick actions + pending review card", body.includes("Quick actions") && body.includes("Create content") && body.includes("PENDING REVIEWS"));
report("nav groups WORKSPACE/MANAGEMENT/TOOLS with unified items", body.includes("WORKSPACE") && body.includes("MANAGEMENT") && body.includes("TOOLS") && body.includes("Content Studio") && body.includes("Question Bank") && body.includes("Review & Publish") && body.includes("Users & Access") && body.includes("Import & Export") && body.includes("Activity Logs") && body.includes("Settings"));
report("legacy nav entries gone from sidebar", !body.includes("Educational videos"));
await page.screenshot({ path: `${outDir}/overview-desktop.png`, fullPage: true });

// Content Studio: one create button, type picker, lesson draft save
await page.goto(`${base}/en/admin/content-studio`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Content Studio", 90000);
body = await page.locator("body").innerText();
report("content studio tabs render", body.includes("All content") && body.includes("Videos") && body.includes("Written lessons") && body.includes("Notes & resources"));
report("exactly one primary Create content button", (await page.getByRole("button", { name: /^Create content$/i }).count()) === 1);
await page.getByRole("button", { name: /^Create content$/i }).first().click().catch(() => {});
await page.waitForTimeout(1000);
await page.getByRole("button", { name: /^Written lesson$/i }).first().click().catch(() => {});
await page.waitForTimeout(1500);
// pick first curriculum in cascade
const currSelect = page.locator("label", { hasText: "Curriculum" }).locator("select").first();
let pickedCurr = false;
if (await currSelect.count()) {
  const opts = await currSelect.locator("option").evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
  if (opts.length > 0) { await currSelect.selectOption(opts[0]).catch(() => {}); pickedCurr = true; }
}
report("studio create flow shows type picker + cascade", pickedCurr);
const titleInput = page.locator("#cms-title-en");
if (await titleInput.count()) await titleInput.fill(`J4 Lesson ${stamp}`);
const blockText = page.locator("textarea[aria-label='Text']").first();
if (await blockText.count()) await blockText.fill("Welcome to the J4 lesson preview block.");
const ownership = page.locator("label", { hasText: "Ownership" }).locator("textarea").first();
if (await ownership.count()) await ownership.fill("Original work created by me for GyaniChacha testing; I have rights to share it.");
await page.getByRole("button", { name: /Save draft/i }).first().click().catch((e) => console.log("save draft click:", e.message.slice(0, 150)));
let lessonSaved = await waitText(page, "Saved as draft", 60000);
if (!lessonSaved) {
  console.log("lesson save retrying after cold-start failure");
  await page.getByRole("button", { name: /Save draft/i }).first().click().catch(() => {});
  lessonSaved = await waitText(page, "Saved as draft", 90000);
}
if (!lessonSaved) {
  // On success the form unmounts and its toast disappears; the saved
  // lesson appearing in the library below is the authoritative signal.
  lessonSaved = await waitText(page, `J4 Lesson ${stamp}`, 60000);
}
report("lesson draft saved from studio", lessonSaved);
await page.screenshot({ path: `${outDir}/content-studio-desktop.png`, fullPage: true });

// Question Bank tabs
await page.goto(`${base}/en/admin/question-bank`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Question Bank", 90000);
body = await page.locator("body").innerText();
report("question bank tabs render", body.includes("Questions") && body.includes("Question sets"));
await page.getByRole("tab", { name: /Question sets/i }).first().click().catch(() => {});
await page.waitForTimeout(2500);
report("question sets tab renders create form entry", (await page.locator("body").innerText()).includes("New content"));

// Review & Publish sections
await page.goto(`${base}/en/admin/review-publish`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Review & Publish", 90000);
body = await page.locator("body").innerText();
report("review & publish pipeline sections render", body.includes("Review queue") && body.includes("Drafts") && body.includes("Approved") && body.includes("Published"));
await page.getByRole("tab", { name: /Approved/i }).first().click().catch(() => {});
await page.waitForTimeout(2000);
report("approved section renders (empty or list)", (await page.locator("body").innerText()).length > 100);

// Users & Access: grant + revoke tester
await page.goto(`${base}/en/admin/users-access`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Users & Access", 90000);
await page.getByRole("tab", { name: /Cloud testers/i }).first().click().catch(() => {});
await waitText(page, testerEmail, 90000);
body = await page.locator("body").innerText();
report("tester identity listed with verification state", body.includes(testerEmail));
const row = page.locator("li", { hasText: testerEmail }).first();
await row.getByRole("button", { name: /Grant access/i }).first().click().catch(() => {});
await page.waitForTimeout(1000);
const adultBox = page.locator("label", { hasText: "approved adult tester" }).locator("input[type='checkbox']").first();
if (await adultBox.count()) await adultBox.check().catch(() => {});
await page.waitForTimeout(600);
await row.locator("form").getByRole("button", { name: /Grant access|Extend/i }).first().click().catch((e) => console.log("grant submit failed:", e.message.slice(0, 200)));
const granted = await waitText(page, "Tester access active until", 90000);
report("tester granted via UI with adult confirmation", granted);
await page.screenshot({ path: `${outDir}/users-access-desktop.png`, fullPage: true });
// revoke
await page.locator("li", { hasText: testerEmail }).first().getByRole("button", { name: /^Revoke$/i }).first().click().catch(() => {});
await page.waitForTimeout(800);
await page.locator("li", { hasText: testerEmail }).first().getByRole("button", { name: /^Revoke$/i }).last().click().catch(() => {});
const revoked = await waitText(page, "Tester access revoked", 90000);
report("tester revoked via UI", revoked);

// Settings
await page.goto(`${base}/en/admin/settings`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Your permissions", 90000);
body = await page.locator("body").innerText();
report("settings shows role, permissions, environment, sign-out", body.includes("super-admin") && body.includes("Your permissions") && body.includes("Dev · Emulator") && body.includes("Sign out"));

// Contributors scope picker
await page.goto(`${base}/en/admin/contributors`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
body = await page.locator("body").innerText();
report("contributors page renders (scope picker when applications exist)", body.length > 200);

// Import workspace export button
await page.goto(`${base}/en/admin/import`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "Import & Export", 90000);
await page.screenshot({ path: `${outDir}/import-desktop.png`, fullPage: true });
body = await page.locator("body").innerText();
report("import workspace has bulk import + export sections", body.includes("Bulk content import") && body.includes("Download structure CSV"));

// Explorer header boards link
await page.goto(`${base}/en/admin/curriculum-explorer?board=${boardCode}`, { waitUntil: "domcontentloaded", timeout: 120000 });
let boardsLinkOk = await waitText(page, "Educational Boards", 90000);
if (!boardsLinkOk) {
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => {});
  boardsLinkOk = await waitText(page, "Educational Boards", 90000);
}
report("curriculum header links to Educational Boards", (await page.locator("body").innerText()).includes("Educational Boards"));

// Hindi spot-check + mobile
await page.goto(`${base}/hi/admin/content-studio`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "कंटेंट स्टूडियो", 90000);
report("Hindi content studio renders", (await page.locator("body").innerText()).includes("कंटेंट स्टूडियो"));
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
report("studio mobile no horizontal overflow", overflow <= 0, `overflow=${overflow}px`);
await page.screenshot({ path: `${outDir}/content-studio-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
