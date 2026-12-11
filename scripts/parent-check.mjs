// Browser drive of the Phase 4B.3 parent/guardian flow against the local
// emulator dev server. Usage: node scripts/parent-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase4b3";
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
const email = `parent.drive.${stamp}@example.com`;
const password = "correct-horse-9";

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));

// Register as parent
await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(800);
await page.check('input[name="eligibility"][value="parent"]');
await page.fill("#register-name", "Parent Tester");
await page.fill("#register-email", email);
await page.fill("#register-password", password);
await page.fill("#register-confirm", password);
await page.click('button[type="submit"]');
await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
report(
  "parent registration reaches verify-email",
  page.url().includes("/verify-email"),
  page.url(),
);

// Apply verification via emulator oobCode
let applied = false;
try {
  const code = await page.evaluate(async (targetEmail) => {
    const res = await fetch("http://127.0.0.1:9099/emulator/v1/projects/demo-gyanichacha/oobCodes");
    if (!res.ok) return null;
    const data = await res.json();
    const entries = data.oobCodes || [];
    const match = [...entries].reverse().find((e) => e.email === targetEmail);
    return match?.oobCode || match?.code || null;
  }, email);
  if (code) {
    await page.goto(
      `http://127.0.0.1:9099/emulator/action?mode=verifyEmail&oobCode=${code}&apiKey=demo-api-key&lang=en&continueUrl=${encodeURIComponent(base + "/en/account")}`,
      { waitUntil: "domcontentloaded" },
    );
    await page.waitForTimeout(1200);
    const btn = page.getByRole("button", { name: /verify/i }).first();
    if (await btn.isVisible().catch(() => false)) await btn.click().catch(() => {});
    await page.waitForTimeout(1000);
    applied = true;
  }
} catch (e) {
  console.log("oob apply error:", String(e).slice(0, 160));
}
report("verification link applied", applied);

// Account: provision as parent
await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page
  .getByRole("button", { name: /Parent \/ guardian account/i })
  .click()
  .catch(() => {});
await page
  .waitForFunction(() => document.body.innerText.includes("Account set up"), null, {
    timeout: 45000,
  })
  .catch(() => {});
let body = await page.locator("body").innerText();
report("provisioned as parent", /Account set up/.test(body) && /Open parent dashboard/.test(body));
await page.screenshot({ path: `${outDir}/account-parent-provisioned.png`, fullPage: true });

// Parent dashboard: add fictional learner
await page.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1500);
await page.fill("#parent-learner-name", "Fictional Learner Drive");
await page.getByRole("button", { name: /Create learner profile/i }).click();
await page
  .waitForFunction(() => document.body.innerText.includes("Pending verification"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report("learner created pending verification", /Pending verification/.test(body));
await page.screenshot({ path: `${outDir}/parent-pending-verification.png`, fullPage: true });

// Synthetic verify (dev only) then grant
await page
  .getByRole("button", { name: /Synthetic verify/i })
  .click()
  .catch(() => {});
await page
  .waitForFunction(() => document.body.innerText.includes("Pending consent"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report("synthetic verification recorded", /Pending consent/.test(body));

await page
  .getByRole("button", { name: /Grant consent/i })
  .click()
  .catch(() => {});
await page
  .waitForFunction(
    () =>
      document.body.innerText.includes("Consent granted") &&
      !!document.querySelector("button[aria-label], button"),
    null,
    { timeout: 45000 },
  )
  .catch(() => {});
await page.waitForTimeout(3000);
body = await page.locator("body").innerText();
report("consent granted + authorized", /Consent granted/.test(body) && /Authorized/.test(body));
await page.screenshot({ path: `${outDir}/parent-consent-granted.png`, fullPage: true });

// Withdraw -> access denied
await page
  .getByRole("button", { name: /Withdraw consent/i })
  .click()
  .catch(() => {});
await page
  .waitForFunction(() => document.body.innerText.includes("Not authorized"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report(
  "consent withdrawn + not authorized",
  /Consent withdrawn/.test(body) && /Not authorized/.test(body),
);
await page.screenshot({ path: `${outDir}/parent-consent-withdrawn.png`, fullPage: true });

// Mobile overflow on parent page
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const mp = await mobile.newPage();
await mp.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(1200);
const overflow = await mp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("parent mobile no overflow", overflow <= 0, `overflow=${overflow}px`);
await mp.screenshot({ path: `${outDir}/parent-mobile.png`, fullPage: true });

// Hindi parent page (signed-out view still renders shell text)
await mp.goto(`${base}/hi/parent`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(1000);
await mp.screenshot({ path: `${outDir}/parent-hi-mobile.png`, fullPage: true });
const overflowHi = await mp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("parent HI mobile no overflow", overflowHi <= 0, `overflow=${overflowHi}px`);

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
