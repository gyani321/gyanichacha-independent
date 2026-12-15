// Browser drive of Phase 5J.5 onboarding (2-step, catalogue-driven).
// Adult registration auto-provisions after verification; the parent segment
// provisions a parent account via the trusted callable REST endpoint
// (ordinary signup no longer offers a parent choice — parent UI deferred,
// machinery retained) and drives the synthetic guardian fixture.
// Usage: node scripts/onboarding-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5j5";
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
const password = "correct-horse-9";

async function verifyViaEmailLink(page, email) {
  const code = await page.evaluate(async (targetEmail) => {
    const res = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-gyanichacha/oobCodes");
    if (!res.ok) return null;
    const data = await res.json();
    const entries = data.oobCodes || [];
    const match = [...entries].reverse().find((e) => e.email === targetEmail);
    return match?.oobCode || match?.code || null;
  }, email);
  if (!code) return false;
  await page.goto(
    `http://127.0.0.1:9099/emulator/action?mode=verifyEmail&oobCode=${code}&apiKey=demo-api-key&lang=en&continueUrl=${encodeURIComponent(base + "/en/account")}`,
    { waitUntil: "domcontentloaded" },
  );
  await page.waitForTimeout(1000);
  const btn = page.getByRole("button", { name: /verify/i }).first();
  if (await btn.isVisible().catch(() => false)) await btn.click().catch(() => {});
  await page.waitForTimeout(800);
  return true;
}

async function registerAdult(page, email) {
  await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  await page.check("#register-adult-confirm");
  await page.fill("#register-name", "Onboarding Tester");
  await page.fill("#register-email", email);
  await page.fill("#register-password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
  await verifyViaEmailLink(page, email);
}

/** Provision a parent account through the trusted callable (REST + ID token). */
async function provisionParentViaApi(email) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const signIn = await fetch(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, returnSecureToken: true }),
        },
      ).then((r) => r.json());
      if (!signIn.idToken) continue;
      const res = await fetch(
        "http://127.0.0.1:5001/demo-gyanichacha/asia-south1/requestAccountProvisioning",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${signIn.idToken}` },
          body: JSON.stringify({ data: { accountType: "parent", adultConfirmed: true } }),
        },
      );
      if (res.status === 200) return true;
    } catch {
      // retry below
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return false;
}

/** Drive the 2-step wizard: first board, preferred grade if offered, stream if shown. */
async function driveWizard(page, preferredGrade) {
  await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
  // State-based wait: cold first-hit callables can take tens of seconds.
  const boardGroup = page.locator('[role="radiogroup"][aria-label="Education board"]');
  await boardGroup.waitFor({ state: "visible", timeout: 180000 }).catch(() => {});
  // If the wizard raced ahead of auto-provisioning, visit /account once
  // (its panel completes provisioning), then return to the wizard.
  let bodyNow = await page.locator("body").innerText().catch(() => "");
  if (/Finish account setup first/.test(bodyNow)) {
    await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
    await page
      .waitForFunction(() => document.body.innerText.includes("Account set up"), null, { timeout: 120000 })
      .catch(() => {});
    await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
    await boardGroup.waitFor({ state: "visible", timeout: 180000 }).catch(() => {});
    bodyNow = await page.locator("body").innerText().catch(() => "");
  }
  const body1 = await page.locator("body").innerText().catch(() => "");
  if (/No education boards are available/.test(body1)) return "no-catalogue";
  if (/complete — nothing was changed|already complete/i.test(body1)) {
    await page.getByRole("link", { name: /dashboard/i }).first().click().catch(() => {});
    await page.waitForURL("**/dashboard", { timeout: 30000 }).catch(() => {});
    return page.url().includes("/dashboard") ? "dashboard" : page.url();
  }
  // Board: first radio whose catalogue entry actually has classes.
  const boardRadios = boardGroup.locator('[role="radio"]');
  const boardCount = await boardRadios.count().catch(() => 0);
  for (let i = 0; i < Math.min(boardCount, 60); i++) {
    await boardRadios.nth(i).click().catch(() => {});
    await page.waitForTimeout(500);
    const gradeCount = await page
      .locator('[role="radiogroup"][aria-label="Academic class"] [role="radio"]')
      .count()
      .catch(() => 0);
    if (gradeCount > 0) break;
  }
  await page.waitForTimeout(800);
  // Grade: preferred if present, else first grade radio.
  const gradeGroup = page.locator('[role="radiogroup"][aria-label="Academic class"]');
  await gradeGroup.waitFor({ state: "visible", timeout: 30000 }).catch(() => {});
  const preferred = gradeGroup.getByRole("radio", { name: String(preferredGrade), exact: true });
  if (await preferred.isVisible().catch(() => false)) {
    await preferred.click().catch(() => {});
  } else {
    await gradeGroup.locator('[role="radio"]').first().click().catch(() => {});
  }
  await page.waitForTimeout(800);
  // Stream appears inline only when configured for the chosen combination.
  const streamGroup = page.locator('[role="radiogroup"][aria-label*="Stream"]');
  if (await streamGroup.isVisible().catch(() => false)) {
    await streamGroup.locator('[role="radio"]').first().click().catch(() => {});
  }
  await page
    .waitForFunction(
      () => {
        const btns = [...document.querySelectorAll("button")];
        const next = btns.find((b) => /^Next$/i.test(b.textContent?.trim() ?? ""));
        return next && !next.disabled;
      },
      null,
      { timeout: 60000 },
    )
    .catch(() => {});
  // Next with transport retries (cold first-hit callable failures).
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.getByRole("button", { name: /^Next$/i }).click().catch(() => {});
    await page.waitForTimeout(2500);
    const onStep2 = await page
      .getByRole("button", { name: /Complete onboarding/i })
      .isVisible()
      .catch(() => false);
    if (onStep2) break;
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const completeBtn = page.getByRole("button", { name: /Complete onboarding/i });
    if (!(await completeBtn.isVisible().catch(() => false))) break;
    await completeBtn.click().catch(() => {});
    await page.waitForTimeout(3000);
    if (page.url().includes("/dashboard")) break;
  }
  await page.waitForURL("**/dashboard", { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(1500);
  return page.url().includes("/dashboard") ? "dashboard" : page.url();
}

// --- Adult flow: register -> verify -> auto-provision -> wizard -> dashboard ---
const adultEmail = `onboard.adult.${stamp}@example.com`;
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));
await registerAdult(page, adultEmail);
await page.goto(`${base}/en/verify-email`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page
  .getByRole("button", { name: /check again/i })
  .click()
  .catch(() => {});
await page.waitForURL((url) => url.pathname.includes("/onboarding") || url.pathname.includes("/dashboard") || url.pathname.includes("/account"), { timeout: 60000 }).catch(() => {});
report(
  "verified adult auto-provisioned and routed onward (no type choice)",
  /onboarding|dashboard|account/.test(page.url()),
  page.url(),
);
await page.screenshot({ path: `${outDir}/onboarding-step1-adult.png`, fullPage: true });
const adultResult = await driveWizard(page, 11);
report("adult onboarding completes to /dashboard", adultResult === "dashboard", adultResult);
const dashBody = await page.locator("body").innerText();
report("dashboard shows class/theme content", /dashboard|Class|Explorer|Achievers|Champions/i.test(dashBody));
await page.screenshot({ path: `${outDir}/onboarding-adult-dashboard.png`, fullPage: true });

// --- Guardian flow: parent provisions via trusted API, synthetic consent, wizard ---
const parentEmail = `onboard.parent.${stamp}@example.com`;
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
const pp = await ctx2.newPage();
await registerAdult(pp, parentEmail);
// Clear the adult intent on a localhost page before trusted parent
// provisioning, so the account panel cannot race it with student creation.
await pp.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" }).catch(() => {});
await pp
  .evaluate(() => sessionStorage.removeItem("gyani.adultConfirmed"))
  .catch(() => {});
const provisioned = await provisionParentViaApi(parentEmail);
report("parent provisioned via trusted callable (UI deferred)", provisioned);
await pp.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
await pp.waitForTimeout(2500);
if (pp.url().includes("/login")) {
  await pp.fill("#login-email", parentEmail).catch(() => {});
  await pp.fill("#login-password", password).catch(() => {});
  await pp.click('button[type="submit"]').catch(() => {});
  await pp.waitForTimeout(4000);
  await pp.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
}
for (let attempt = 0; attempt < 4; attempt++) {
  const found = await pp
    .waitForSelector("#parent-learner-name", { timeout: 45000 })
    .then(() => true)
    .catch(() => false);
  if (found) break;
  await pp.getByRole("button", { name: /^Retry$/i }).first().click().catch(() => {});
  await pp.waitForTimeout(2000);
}
await pp.fill("#parent-learner-name", "Onboarding Learner Drive").catch(() => {});
await pp.getByRole("button", { name: /Create learner profile/i }).click().catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Pending verification"), null, { timeout: 45000 })
  .catch(() => {});
await pp.getByRole("button", { name: /Synthetic verify/i }).click().catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Pending consent"), null, { timeout: 45000 })
  .catch(() => {});
await pp.getByRole("button", { name: /Grant consent/i }).click().catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Consent granted"), null, { timeout: 45000 })
  .catch(() => {});
await pp.waitForTimeout(1200);
const guardianResult = await driveWizard(pp, 2);
report("guardian onboarding completes to /dashboard", guardianResult === "dashboard", guardianResult);

// --- Overflow at 320 on onboarding ---
await page.setViewportSize({ width: 320, height: 800 });
await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
let overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("onboarding EN @320 no overflow", overflow <= 0, `overflow=${overflow}px`);
await page.goto(`${base}/hi/onboarding`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("onboarding HI @320 no overflow", overflow <= 0, `overflow=${overflow}px`);
await page.screenshot({ path: `${outDir}/onboarding-hi-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
