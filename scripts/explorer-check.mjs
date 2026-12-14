// Browser drive of Phase 5J.3 accordion Curriculum Explorer (emulator only).
// Usage: node scripts/explorer-check.mjs [baseUrl] [outDir]
// Requires: persistent emulator suite + dev server already running.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5j3";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const FN = "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";
const KEY = "demo-api-key";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stamp = Date.now();
const password = "correct-horse-9";
const superEmail = `explorer3.super.${stamp}@example.com`;
const boardCode = `explorer3-board-${stamp}`;
const streamName = `Manual Science ${stamp}`;
const subjectName = `Manual Mathematics ${stamp}`;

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
    { cwd: root, encoding: "utf8", timeout: 180000, shell: process.platform === "win32" },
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

async function waitText(page, text, timeout = 60000) {
  await page
    .waitForFunction((t) => document.body.innerText.includes(t), text, { timeout })
    .catch(() => {});
  return (await page.locator("body").innerText()).includes(text);
}

async function clickRowButton(prefix, textIncludes) {
  return page.evaluate(
    ({ p, t }) => {
      const rows = [...document.querySelectorAll("button[data-node-row-label]")];
      const row = rows.find(
        (b) => b.dataset.nodeRowLabel.startsWith(p) && b.textContent.includes(t),
      );
      if (row) {
        row.click();
        return true;
      }
      return false;
    },
    { p: prefix, t: textIncludes },
  );
}

async function clickAddButton(labelIncludes) {
  return page.evaluate((t) => {
    const btns = [...document.querySelectorAll("button")];
    const btn = btns.find((b) => b.textContent.trim().includes(t));
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }, labelIncludes);
}

async function openMenuAndClick(itemText) {
  const opened = await page.evaluate((t) => {
    const btn = [...document.querySelectorAll("button")].find((b) =>
      (b.getAttribute("aria-label") ?? "").includes(t),
    );
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }, itemText);
  await page.waitForTimeout(600);
  return opened;
}

// --- Setup: super-admin + board via trusted callable ---
const token = await makeVerifiedUser(superEmail);
runBootstrap(superEmail, "super-admin");
report("bootstrap super-admin", true);
const boardRes = await call(token, "createBoard", {
  code: boardCode,
  nameEn: "Explorer3 Test Board",
  nameHi: "एक्सप्लोरर3 परीक्षण बोर्ड",
  shortName: "EXPL3",
  category: "state",
  region: "Test",
});
report("board created via callable", boardRes.status === 200, JSON.stringify(boardRes.body).slice(0, 120));

// Warm every callable the drive touches (emulator first-hit loads can exceed
// the browser transport deadline; the integration suite warms the same way).
for (const [name, data] of [
  ["listBoards", { limit: 5 }],
  ["listSubjects", { limit: 5 }],
  ["listStreams", { limit: 5 }],
  ["listGradeConfigs", { boardId: boardCode, limit: 5 }],
  ["listCurricula", { boardId: boardCode, limit: 5 }],
  ["createGradeConfig", { boardId: boardCode, grade: 12, displayOrder: 12, streamIds: [] }],
  ["associateStreamToClass", { boardId: "missing-board", grade: 11, streamNameEn: "Warm" }],
  ["addSubjectToCurriculum", { boardId: "missing-board", grade: 6, subjectNameEn: "Warm" }],
  ["listChapters", { curriculumId: "missing", limit: 5 }],
  ["listTopics", { chapterId: "missing", limit: 5 }],
  ["createChapter", { code: "warm-up", curriculumId: "missing", titleEn: "Warm", titleHi: "Warm", chapterNumber: 1 }],
  ["createTopic", { code: "warm-up", chapterId: "missing", titleEn: "Warm", titleHi: "Warm", order: 1 }],
  ["updateChapter", { id: "missing", titleEn: "Warm" }],
  ["updateTopic", { id: "missing", titleEn: "Warm" }],
  ["importContentRows", { type: "chapters", importKey: "warm-up-key-123", dryRun: true, rows: [{ code: "warm-up", curriculumId: "missing", titleEn: "Warm", titleHi: "Warm", chapterNumber: 1 }] }],
  ["listContentRevisions", { topicId: "missing", limit: 5 }],
]) {
  await call(token, name, data).catch(() => {});
}
console.log("callable warm-up complete");

// --- UI drive ---
const browser = await chromium.launch({ executablePath: exe, headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));

await page.goto(`${base}/en/admin/login`, { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1000);
await page.fill("#login-email", superEmail);
await page.fill("#login-password", password);
await page.click('button[type="submit"]');
await page.waitForTimeout(3000);

await page.goto(`${base}/en/admin/curriculum-explorer?board=${boardCode}`, {
  waitUntil: "domcontentloaded",
  timeout: 120000,
});
await waitText(page, "Dev · Emulator", 60000);
await waitText(page, "Explorer3 Test Board", 60000);
let body = await page.locator("body").innerText();
report("env badge shows emulator in emulator mode", body.includes("Dev · Emulator"));
report("sidebar has Curriculum Explorer, legacy academic entries gone", body.includes("Curriculum Explorer") && !body.includes("Classes & streams") && !body.includes("Chapters & topics"));
report("full-width hierarchy, no details panel heading", body.includes("EXPL3") && !body.includes("Selected item details"));
await page.screenshot({ path: `${outDir}/explorer-board-desktop.png`, fullPage: true });

// --- Add class (grade 11) from board row; no stream controls ---
await clickAddButton("Add a class");
await page.waitForTimeout(800);
// class select is labelled "Class"
const gradeSelect = page.locator("label", { hasText: "Class" }).locator("select").first();
await gradeSelect.selectOption("11").catch(() => {});
body = await page.locator("body").innerText();
report("class form shows no stream checkboxes/selects for manual creation", !body.includes("Existing stream") && !body.includes("Allowed streams"));
await page.getByRole("button", { name: /^Create class$/i }).first().click().catch(() => {});
const classOk = await waitText(page, "Created: Class 11", 90000);
report("class created via row form and highlighted notice shown", classOk);
await clickRowButton("board:", "EXPL3").catch(() => {});
await page.waitForTimeout(1000);
body = await page.locator("body").innerText();
report("new class immediately visible in hierarchy", body.includes("Class 11"));
await page.screenshot({ path: `${outDir}/explorer-class-desktop.png`, fullPage: true });

// --- Failed creation feedback: duplicate class keeps form + shows error ---
await clickAddButton("Add a class");
await page.waitForTimeout(600);
await gradeSelect.selectOption("11").catch(() => {});
await page.getByRole("button", { name: /^Create class$/i }).first().click().catch(() => {});
await page.waitForTimeout(6000);
body = await page.locator("body").innerText();
report("duplicate class shows error and form stays open", body.includes("already exists") && body.includes("Add a class"));
await page.keyboard.press("Escape").catch(() => {});
// close the form via its add toggle
await clickAddButton("Add a class").catch(() => {});
await page.waitForTimeout(500);

// --- Add stream manually on Class 11 row ---
await clickRowButton("board:", "EXPL3");
await page.waitForTimeout(1500);
await clickRowButton("class:", "Class 11");
await page.waitForTimeout(1500);
await clickAddButton("Add stream");
await page.waitForTimeout(800);
const streamInput = page.locator("label", { hasText: "New stream name" }).locator("input").first();
if (await streamInput.count()) await streamInput.fill(streamName);
await page.getByRole("button", { name: /^Add stream$/i }).first().click().catch(() => {});
const streamOk = await waitText(page, streamName, 90000);
report("stream manually created and immediately visible", streamOk);
await page.screenshot({ path: `${outDir}/explorer-stream-desktop.png`, fullPage: true });

// --- Add subject manually on stream row ---
await clickAddButton("Add subject");
await page.waitForTimeout(800);
const subjectInput = page.locator("label", { hasText: "Subject name (English)" }).locator("input").first();
if (await subjectInput.count()) await subjectInput.fill(subjectName);
await page.getByRole("button", { name: /Create and add subject/i }).first().click().catch(() => {});
const subjectOk = await waitText(page, `Created: ${subjectName}`, 90000);
report("subject manually created+associated and immediately visible", subjectOk || (await waitText(page, subjectName, 30000)));
await page.screenshot({ path: `${outDir}/explorer-subject-desktop.png`, fullPage: true });

// --- Duplicate subject name offers reuse instead of duplicating ---
await clickAddButton("Add subject");
await page.waitForTimeout(600);
const subjectInput2 = page.locator("label", { hasText: "Subject name (English)" }).locator("input").first();
if (await subjectInput2.count()) await subjectInput2.fill(subjectName);
await page.waitForTimeout(1200);
body = await page.locator("body").innerText();
report("duplicate subject name offers reuse of existing catalogue subject", body.includes("already exists in the catalogue"));
const reuseBtn = page.getByRole("button", { name: new RegExp(`Use existing subject`) }).first();
if (await reuseBtn.count()) await reuseBtn.click().catch(() => {});
await page.waitForTimeout(800);
await page.getByRole("button", { name: /Add existing subject/i }).first().click().catch(() => {});
await page.waitForTimeout(6000);
const subjectRowCount = await page.evaluate(
  (name) =>
    [...document.querySelectorAll("button[data-node-row-label^='subject:']")].filter((b) =>
      b.textContent.includes(name),
    ).length,
  subjectName,
);
report("reuse association does not duplicate the subject node", subjectRowCount === 1, `rows=${subjectRowCount}`);

// --- Add chapter on subject row ---
console.log("add-chapter buttons:", await page.getByRole("button", { name: /Create chapter/i }).count());
await page.getByRole("button", { name: /Create chapter/i }).first().click();
await waitText(page, "Chapter number", 30000);
const chapterInput = page.locator("label", { hasText: "Title (English)" }).locator("input").first();
console.log("chapter title inputs:", await chapterInput.count());
if (await chapterInput.count()) await chapterInput.fill("Rational Numbers");
await page.getByRole("button", { name: /^Create chapter$/i }).first().click().catch((e) => console.log("chapter submit click failed:", e.message.slice(0, 200)));
const chapterOk = await waitText(page, "Created: Rational Numbers", 90000);
report("chapter created and immediately visible", chapterOk || (await waitText(page, "Rational Numbers", 30000)));

// --- Add topic on chapter row ---
await clickRowButton("chapter:", "Rational Numbers");
await page.waitForTimeout(1500);
console.log("add-topic buttons:", await page.getByRole("button", { name: /Create topic/i }).count());
await page.getByRole("button", { name: /Create topic/i }).first().click().catch((e) => console.log("topic add click failed:", e.message.slice(0, 200)));
await page.waitForTimeout(800);
const topicInput = page.locator("label", { hasText: "Title (English)" }).locator("input").first();
console.log("topic title inputs:", await topicInput.count());
if (await topicInput.count()) await topicInput.fill("Introduction to Rational Numbers");
await page.getByRole("button", { name: /^Create topic$/i }).first().click().catch((e) => console.log("topic submit click failed:", e.message.slice(0, 200)));
const topicOk = await waitText(page, "Created: Introduction to Rational Numbers", 90000);
report("topic created and immediately visible", topicOk || (await waitText(page, "Introduction to Rational Numbers", 30000)));

// --- Bulk chapters via overflow menu ---
console.log("subject menu opened:", await openMenuAndClick(`More actions for ${subjectName}`));
await page.waitForTimeout(800);
console.log("menus in DOM:", await page.evaluate(() => document.querySelectorAll('[role="menu"]').length));
await page.screenshot({ path: `${outDir}/probe-bulk-menu.png`, fullPage: true });
console.log("bulk menu items:", await page.getByRole("menuitem", { name: /Bulk add chapters/i }).count());
await page.getByRole("menuitem", { name: /Bulk add chapters/i }).first().click().catch((e) => console.log("bulk menu click failed:", e.message.slice(0, 200)));
await waitText(page, "Chapter titles", 30000);
await page.waitForTimeout(500);
const bulkArea = page.locator("label", { hasText: "Chapter titles" }).locator("textarea").first();
if (await bulkArea.count()) {
  await bulkArea.fill("Linear Equations\nInequalities");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Create 2 chapter\(s\)/i }).first().click().catch(() => {});
}
const bulkOk = await waitText(page, "Created 2 record(s)", 90000);
report("bulk chapter entry via overflow menu creates chapters", bulkOk && (await waitText(page, "Linear Equations", 30000)));

// --- Reorder via chapter overflow menu (move Linear Equations up) ---
await waitText(page, "Linear Equations", 60000);
await page.waitForTimeout(1000);
await openMenuAndClick("More actions for 2. Linear Equations");
await page.waitForTimeout(500);
await page.getByRole("menuitem", { name: /Move .* up/i }).first().click().catch((e) => console.log("move click failed:", e.message.slice(0, 200)));
await page
  .waitForFunction(
    () => {
      const text = document.body.innerText;
      const l = text.indexOf("1. Linear Equations");
      const r = text.indexOf("2. Rational Numbers");
      return l > -1 && r > -1 && l < r;
    },
    null,
    { timeout: 90000 },
  )
  .catch(() => {});
body = await page.locator("body").innerText();
const idxLinear = body.indexOf("1. Linear Equations");
const idxRational = body.indexOf("2. Rational Numbers");
report("chapter reorder via menu persists (Linear before Rational)", idxLinear > -1 && idxRational > -1 && idxLinear < idxRational, `linear@${idxLinear} rational@${idxRational}`);

// --- CSV import via subject overflow menu ---
const csvPath = resolve(tmpdir(), `explorer3-import-${stamp}.csv`);
await writeFile(
  csvPath,
  [
    "chapterNumber,chapterTitleEn,chapterTitleHi,topicNumber,topicTitleEn,topicTitleHi,descriptionEn",
    '9,"CSV Chapter Nine","CSV अध्याय नौ",1,"CSV Topic One","CSV विषय एक",""',
  ].join("\r\n"),
  "utf8",
);
await openMenuAndClick(`More actions for ${subjectName}`);
await page.waitForTimeout(500);
await page.getByRole("menuitem", { name: /Structured CSV import/i }).first().click().catch(() => {});
await page.waitForTimeout(800);
const fileInput = page.locator('input[type="file"]').first();
let csvOk = false;
if (await fileInput.count()) {
  await fileInput.setInputFiles(csvPath).catch((e) => console.log("csv setInputFiles:", e.message.slice(0, 160)));
  await page.waitForTimeout(1500);
  const dryBtn = page.getByRole("button", { name: /Validate \(dry-run\)/i }).first();
  if (await dryBtn.count()) {
    await dryBtn.click().catch(() => {});
    await waitText(page, "Dry-run passed", 60000);
    await page.waitForTimeout(800);
    const confirmBtn = page.getByRole("button", { name: /Confirm import/i }).first();
    if (await confirmBtn.count()) await confirmBtn.click().catch(() => {});
    csvOk = await waitText(page, "CSV Chapter Nine", 90000);
  }
}
report("structured CSV import via menu creates draft chapter", csvOk);
await page.screenshot({ path: `${outDir}/explorer-csv-desktop.png`, fullPage: true });

// --- Refresh persistence: records still visible after reload ---
await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, subjectName, 90000);
await page.screenshot({ path: `${outDir}/explorer-after-refresh.png`, fullPage: true });
body = await page.locator("body").innerText();
report("records remain visible after browser refresh (persisted expansion)", body.includes(subjectName) && body.includes("Class 11"));

// --- Hindi + mobile ---
await page.goto(`${base}/hi/admin/curriculum-explorer?board=${boardCode}`, { waitUntil: "domcontentloaded", timeout: 120000 });
await waitText(page, "पाठ्यक्रम एक्सप्लोरर", 60000);
body = await page.locator("body").innerText();
report("Hindi explorer renders", body.includes("पाठ्यक्रम एक्सप्लोरर"));
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(1500);
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("explorer mobile no horizontal overflow", overflow <= 0, `overflow=${overflow}px`);
await page.screenshot({ path: `${outDir}/explorer-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
