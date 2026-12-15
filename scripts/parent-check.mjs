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

// Register (Phase 5J.5: ordinary signup is adult-only; parent provisioning
// happens through the trusted callable below — parent UI deferred).
await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(800);
await page.check("#register-adult-confirm");
await page.fill("#register-name", "Parent Tester");
await page.fill("#register-email", email);
await page.fill("#register-password", password);
await page.click('button[type="submit"]');
await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
report(
  "parent registration reaches verify-email",
  page.url().includes("/verify-email"),
  page.url(),
);

// Apply verification via emulator oobCode through the REST API (avoids the
// browser email-link redirect racing trusted parent provisioning).
let applied = false;
try {
  const listRes = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-gyanichacha/oobCodes",
  );
  const data = listRes.ok ? await listRes.json() : null;
  const entries = data?.oobCodes || data?.codes || [];
  const match = [...entries].reverse().find((e) => e.email === email);
  const code = match?.oobCode || match?.code || null;
  if (code) {
    const upd = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-api-key",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oobCode: code, returnSecureToken: true }),
      },
    );
    applied = upd.ok;
    // Drop the adult auto-provision intent before any /account visit.
    await page.evaluate(() => {
      sessionStorage.removeItem("gyani.adultConfirmed");
    }).catch(() => {});
  }
} catch (e) {
  console.log("oob apply error:", String(e).slice(0, 160));
}
report("verification link applied", applied);

// Account: provision as parent via the trusted callable (REST + ID token).
async function provisionParentViaApi() {
  const signIn = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  ).then((r) => r.json());
  if (!signIn.idToken) return false;
  const res = await fetch(
    "http://127.0.0.1:5001/demo-gyanichacha/asia-south1/requestAccountProvisioning",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${signIn.idToken}` },
      body: JSON.stringify({ data: { accountType: "parent", adultConfirmed: true } }),
    },
  );
  return res.status === 200;
}
const parentProvisioned = await provisionParentViaApi();
report("parent provisioned via trusted callable", parentProvisioned);
await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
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
await page.waitForSelector("#parent-learner-name", { timeout: 120000 }).catch(() => {});
await page.fill("#parent-learner-name", "Fictional Learner Drive").catch(() => {});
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
