// Browser + REST drive of Phase 4B.5 personalized dashboards.
// Users are provisioned/onboarded via emulator REST + callables, then each
// grade band is signed in through the real UI for screenshots/assertions.
// Usage: node scripts/dashboard-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase4b5";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const FN = "http://127.0.0.1:5001/demo-gyanichacha/asia-south1";
const KEY = "demo-api-key";
const stamp = Date.now();
const password = "correct-horse-9";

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

async function oobCode(email) {
  const res = await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`);
  if (!res.ok) return null;
  const data = await res.json();
  const match = [...(data.oobCodes || [])].reverse().find((e) => e.email === email);
  return match?.oobCode || match?.code || null;
}

async function makeVerifiedUser(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", {
    email,
    password,
    returnSecureToken: true,
  });
  // Trigger a verification code, then apply it.
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken: signed.idToken,
  });
  const code = await oobCode(email);
  if (code) {
    await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: code });
  }
  const login = await rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
  return login.idToken;
}

async function call(token, name, data) {
  const res = await fetch(`${FN}/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  return body.result ?? body.error ?? body;
}

async function provisionAndOnboard(token, accountType, grade, extra = {}) {
  // Phase 5J.5 contract: new accounts require the adult confirmation the
  // UI checkbox sends (fixture adaptation; assertions unchanged).
  await call(token, "requestAccountProvisioning", { accountType, adultConfirmed: true });
  return call(token, "completeOnboarding", {
    ...(extra.learnerId ? { learnerId: extra.learnerId } : {}),
    profile: {
      learningProgram: "school",
      boardId: "cbse",
      grade,
      streamId: grade >= 11 ? "science" : null,
      interfaceLanguage: "en",
      contentLanguages: ["en"],
      learningPreferences: [],
    },
  });
}

const browser = await chromium.launch({ executablePath: exe, headless: true });

async function loginUi(page, email) {
  await page.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  await page.fill("#login-email", email);
  await page.fill("#login-password", password);
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2500);
}

const bands = [
  { grade: 2, theme: "Little Explorers", shot: "dashboard-grade2-little.png" },
  { grade: 5, theme: "Young Explorers", shot: "dashboard-grade5-young.png" },
  { grade: 8, theme: "Knowledge Champions", shot: "dashboard-grade8-champions.png" },
  { grade: 11, theme: "Future Achievers", shot: "dashboard-grade11-achievers.png" },
];

for (const band of bands) {
  const email = `dash.grade${band.grade}.${stamp}@example.com`;
  const token = await makeVerifiedUser(email);
  const done = await provisionAndOnboard(token, "adult-learner", band.grade);
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  await loginUi(page, email);
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
  await page
    .waitForFunction(
      (theme) => document.body.innerText.toLowerCase().includes(theme.toLowerCase()),
      band.theme,
      { timeout: 45000 },
    )
    .catch(() => {});
  await page.waitForTimeout(600);
  const body = await page.locator("body").innerText();
  report(
    `grade ${band.grade} dashboard shows ${band.theme}`,
    body.toLowerCase().includes(band.theme.toLowerCase()) && body.includes(`Class ${band.grade}`),
    body.slice(0, 120).replace(/\s+/g, " "),
  );
  report(
    `grade ${band.grade} onboarding callable accepted`,
    !!done && !("message" in done && done.message),
  );
  await page.screenshot({ path: `${outDir}/${band.shot}`, fullPage: true });
  if (band.grade === 8) {
    // Profile major-change flow: grade 8 -> 4 (theme becomes Young Explorers).
    await page.goto(`${base}/en/profile`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    await page
      .getByRole("radio", { name: "4", exact: true })
      .click()
      .catch(async () => {
        await page.locator("button", { hasText: /^4$/ }).first().click();
      });
    await page
      .getByRole("button", { name: /Save preferences/i })
      .click()
      .catch(() => {});
    await page.waitForTimeout(1200);
    const confirmVisible = /will change/.test(await page.locator("body").innerText());
    report("major change requires confirmation", confirmVisible);
    await page
      .getByRole("button", { name: /Confirm and save/i })
      .click()
      .catch(() => {});
    await page
      .waitForFunction(() => document.body.innerText.includes("Preferences saved"), null, {
        timeout: 45000,
      })
      .catch(() => {});
    const afterSave = await page.locator("body").innerText();
    report("profile theme updates after grade change", /young explorers/i.test(afterSave));
    await page.screenshot({ path: `${outDir}/profile-grade-changed.png`, fullPage: true });
    await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
    await page
      .waitForFunction(() => /young explorers/i.test(document.body.innerText), null, {
        timeout: 45000,
      })
      .catch(() => {});
    const dashBody = await page.locator("body").innerText();
    report("dashboard follows new grade theme", /young explorers/i.test(dashBody));
  }
  await ctx.close();
}

// Guardian flow: parent + granted learner (Class 3), then withdraw live.
const parentEmail = `dash.parent.${stamp}@example.com`;
const parentToken = await makeVerifiedUser(parentEmail);
await call(parentToken, "requestAccountProvisioning", { accountType: "parent", adultConfirmed: true });
const created = await call(parentToken, "createGuardianLearnerProfile", {
  displayName: "Dashboard Learner Drive",
  idempotencyKey: `dashboard-drive-${stamp}`,
});
const learnerId = created.learnerId;
await call(parentToken, "syntheticVerifyGuardian", { learnerId });
await call(parentToken, "grantLearnerConsent", { learnerId });
await provisionAndOnboard(parentToken, "parent", 3, { learnerId });

const gctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const gp = await gctx.newPage();
await loginUi(gp, parentEmail);
await gp.goto(`${base}/dashboard?learnerId=${encodeURIComponent(learnerId)}`, {
  waitUntil: "domcontentloaded",
});
await gp.waitForTimeout(2500);
let gbody = await gp.locator("body").innerText();
report("guardian dashboard shows Little Explorers", /little explorers/i.test(gbody));
await gp.screenshot({ path: `${outDir}/dashboard-guardian-mobile.png`, fullPage: true });
const overflow = await gp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("guardian dashboard mobile no overflow", overflow <= 0, `overflow=${overflow}px`);

// Withdraw from a second context, then refocus the first and expect blocked state.
const wctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const wp = await wctx.newPage();
await loginUi(wp, parentEmail);
await wp.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
await wp.waitForLoadState("networkidle").catch(() => {});
await wp.waitForTimeout(2000);
await wp
  .getByRole("button", { name: /Withdraw consent/i })
  .click()
  .catch(() => {});
await wp.waitForTimeout(2500);

await gp.evaluate(() => window.dispatchEvent(new Event("focus")));
// Refetch latency on this emulator can reach several seconds (Phase
// 5B.1E measurements); wait for the blocked state itself, bounded.
await gp
  .waitForFunction(
    () => /consent is required/i.test(document.body.innerText),
    null,
    { timeout: 25000 },
  )
  .catch(() => {});
await gp.waitForTimeout(500);
gbody = await gp.locator("body").innerText();
report(
  "withdrawal blocks dashboard on refetch",
  /consent is required/i.test(gbody) && !/little explorers/i.test(gbody),
);
await gp.screenshot({ path: `${outDir}/dashboard-after-withdrawal.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
