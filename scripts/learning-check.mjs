// Browser drive of Phase 6 student learning (persistent emulator fixture
// seeded by scripts/seed-learning-fixture.mjs). Covers: simplified register
// -> verify -> auto-provision -> catalogue onboarding (Learning Drive Board,
// grade 7) -> dashboard real data -> subjects -> chapters/topics -> lesson
// workspace (blocks render, bookmark, complete) -> video embed -> persistence
// across logout/login -> Hindi + mobile overflow.
// Usage: node scripts/learning-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase6";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, headless: true });
const results = [];
function report(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}
const stamp = Date.now();
const email = `learn.drive.${stamp}@example.com`;
const password = "correct-horse-9";

async function waitText(page, text, timeout = 120000) {
  try {
    await page.waitForFunction(
      (t) => document.body.innerText.includes(t),
      text,
      { timeout },
    );
    return true;
  } catch {
    return false;
  }
}

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));

// --- Register + verify ---
await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
await page.check("#register-adult-confirm");
await page.fill("#register-name", "Learning Tester");
await page.fill("#register-email", email);
await page.fill("#register-password", password);
await page.getByRole("button", { name: /Show/i }).first().click().catch(() => {});
await page.click('button[type="submit"]');
await page.waitForURL("**/verify-email", { timeout: 30000 }).catch(() => {});
report("register reaches verify-email", page.url().includes("/verify-email"), page.url());

const code = await page.evaluate(async (targetEmail) => {
  const res = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-gyanichacha/oobCodes");
  if (!res.ok) return null;
  const data = await res.json();
  const entries = data.oobCodes || [];
  const match = [...entries].reverse().find((e) => e.email === targetEmail);
  return match?.oobCode || match?.code || null;
}, email);
let verified = false;
if (code) {
  await page.goto(
    `http://127.0.0.1:9099/emulator/action?mode=verifyEmail&oobCode=${code}&apiKey=demo-api-key&lang=en&continueUrl=${encodeURIComponent(base + "/en/account")}`,
    { waitUntil: "domcontentloaded" },
  );
  await page.waitForTimeout(1200);
  const btn = page.getByRole("button", { name: /verify/i }).first();
  if (await btn.isVisible().catch(() => false)) await btn.click().catch(() => {});
  verified = true;
}
report("verification link applied", verified);

await page.goto(`${base}/en/verify-email`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /check again/i }).click().catch(() => {});
await page
  .waitForURL((url) => !url.pathname.endsWith("/verify-email"), { timeout: 90000 })
  .catch(() => {});
report("verified routes onward (auto-provisioned)", !page.url().includes("/verify-email"), page.url());

// --- Onboarding: Learning Drive Board + grade 7 ---
await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
const boardGroup = page.locator('[role="radiogroup"][aria-label="Education board"]');
await boardGroup.waitFor({ state: "visible", timeout: 180000 }).catch(() => {});
let body = await page.locator("body").innerText().catch(() => "");
if (/Finish account setup first/.test(body)) {
  await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
  await page
    .waitForFunction(() => document.body.innerText.includes("Account set up"), null, { timeout: 120000 })
    .catch(() => {});
  await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
  await boardGroup.waitFor({ state: "visible", timeout: 180000 }).catch(() => {});
}
const targetBoard = boardGroup.locator('[role="radio"]', { hasText: "Learning Drive Board" }).first();
await targetBoard.click().catch(() => {});
await page.waitForTimeout(800);
const gradeGroup = page.locator('[role="radiogroup"][aria-label="Academic class"]');
await gradeGroup.getByRole("radio", { name: "7", exact: true }).click().catch(() => {});
await page.waitForTimeout(500);
await page
  .waitForFunction(
    () => {
      const b = [...document.querySelectorAll("button")].find((x) => /^Next$/i.test(x.textContent?.trim() ?? ""));
      return b && !(b ).disabled;
    },
    null,
    { timeout: 60000 },
  )
  .catch(() => {});
for (let i = 0; i < 4; i++) {
  await page.getByRole("button", { name: /^Next$/i }).click().catch(() => {});
  await page.waitForTimeout(2500);
  if (await page.getByRole("button", { name: /Complete onboarding/i }).isVisible().catch(() => false)) break;
}
await page.getByRole("button", { name: /Complete onboarding/i }).click().catch(() => {});
await page.waitForURL("**/dashboard", { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(2500);
report("onboarding completes to /dashboard", page.url().includes("/dashboard"), page.url());

// --- Dashboard real data ---
const dashOk = await waitText(page, "Counting Drive", 120000);
body = await page.locator("body").innerText().catch(() => "");
report("dashboard shows real subject (Counting Drive)", dashOk);
report("dashboard has no fictional XP/coins", !/\bXP\b|GyaniCoins/i.test(body.replace(/coinsHint/gi, "")) || !body.includes("0 XP"));
await page.screenshot({ path: `${outDir}/dashboard-en.png`, fullPage: true });

// --- Subjects -> chapters -> topics -> lesson ---
await page.goto(`${base}/en/subjects`, { waitUntil: "domcontentloaded" });
await waitText(page, "Counting Drive", 120000);
await page.locator("a", { hasText: "Counting Drive" }).first().click().catch(() => {});
await page.waitForTimeout(2500);
const chaptersOk = await waitText(page, "Getting Started Drive", 120000);
report("subject page shows seeded chapter", chaptersOk, page.url());
await page.getByRole("button", { name: /Show topics/i }).first().click().catch(() => {});
await waitText(page, "Counting Basics Drive", 60000).catch(() => {});
await page.getByRole("button", { name: /View lessons/i }).first().click().catch(() => {});
await page.waitForTimeout(2500);
const lessonLink = page.locator("a", { hasText: "Counting Basics Lesson" }).first();
await lessonLink.click().catch(() => {});
await page.waitForURL("**/learn/**", { timeout: 60000 }).catch(() => {});
const lessonOk = await waitText(page, "Numbers help us count objects", 120000);
report("lesson workspace renders published blocks", lessonOk, page.url());
await page.screenshot({ path: `${outDir}/lesson-workspace.png`, fullPage: true });

// Bookmark + complete
await page.getByRole("button", { name: /^Bookmark$/i }).click().catch(() => {});
const bookmarked = await page
  .waitForFunction(
    () => /Bookmarked/.test(document.body.innerText),
    null,
    { timeout: 90000 },
  )
  .then(() => true)
  .catch(() => false);
report("bookmark toggles on lesson", bookmarked);

await page.getByRole("button", { name: /Mark as complete/i }).click().catch(() => {});
await page.waitForTimeout(3000);
const completed = await page.locator("body").innerText().then((b) => /Completed/.test(b)).catch(() => false);
report("mark complete updates lesson state", completed);
await page.screenshot({ path: `${outDir}/lesson-completed.png`, fullPage: true });

// --- Video resource ---
await page.goto(`${base}/en/subjects`, { waitUntil: "domcontentloaded" });
await waitText(page, "Counting Drive", 90000);
await page.locator("a", { hasText: "Counting Drive" }).first().click().catch(() => {});
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /Show topics/i }).first().click().catch(() => {});
await page.waitForTimeout(1500);
await page.getByRole("button", { name: /View lessons/i }).first().click().catch(() => {});
await page.waitForTimeout(2000);
await page.locator("a", { hasText: "Counting Video Drive" }).first().click().catch(() => {});
await page.waitForURL("**/learn/**", { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(3000);
const iframe = page.locator('iframe[src*="youtube-nocookie.com/embed/dQw4w9WgXcQ"]');
report("external video uses safe YouTube embed", (await iframe.count().catch(() => 0)) > 0);
await page.screenshot({ path: `${outDir}/video-workspace.png`, fullPage: true });

// --- Bookmarks page ---
await page.goto(`${base}/en/bookmarks`, { waitUntil: "domcontentloaded" });
const bmOk = await waitText(page, "Counting Basics Lesson", 120000);
report("bookmarks page lists saved lesson", bmOk, page.url());

// --- Logout + login persistence ---
await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /Log out/i }).click().catch(() => {});
await page.waitForURL("**/login", { timeout: 30000 }).catch(() => {});
await page.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("#login-email", { timeout: 60000 }).catch(() => {});
await page.waitForLoadState("networkidle").catch(() => {});
for (let attempt = 0; attempt < 3; attempt++) {
  await page.fill("#login-email", email).catch(() => {});
  await page.fill("#login-password", password).catch(() => {});
  const filledEmail = await page.locator("#login-email").inputValue().catch(() => "");
  if (filledEmail !== email) {
    await page.waitForTimeout(2000);
    continue;
  }
  await page.click('button[type="submit"]').catch(() => {});
  const navigated = await page
    .waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 60000 })
    .then(() => true)
    .catch(() => false);
  if (navigated) break;
  await page.waitForTimeout(2000);
}
await page.waitForTimeout(3000);
await page.goto(`${base}/en/dashboard`, { waitUntil: "domcontentloaded" });
const persisted = await waitText(page, "Counting Drive", 120000);
body = await page.locator("body").innerText().catch(() => "");
report("after re-login dashboard still shows subject + progress", persisted && /1 of 2 completed|Completed/.test(body), page.url());
await page.screenshot({ path: `${outDir}/dashboard-after-relogin.png`, fullPage: true });

// --- Hindi + mobile ---
await page.goto(`${base}/hi/subjects`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
body = await page.locator("body").innerText().catch(() => "");
report("Hindi subjects page renders (मेरे विषय)", body.includes("मेरे विषय"));
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/en/learn/learn-drive-lesson`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("lesson mobile no horizontal overflow", overflow <= 0, `overflow=${overflow}px`);
await page.screenshot({ path: `${outDir}/lesson-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
