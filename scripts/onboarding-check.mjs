// Browser drive of Phase 4B.4 onboarding (adult + guardian-managed flows).
// Usage: node scripts/onboarding-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase4b4";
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

async function register(page, email, choice) {
  await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(700);
  await page.check(`input[name="eligibility"][value="${choice}"]`);
  await page.fill("#register-name", "Onboarding Tester");
  await page.fill("#register-email", email);
  await page.fill("#register-password", password);
  await page.fill("#register-confirm", password);
  await page.click('button[type="submit"]');
  await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
  await verifyViaEmailLink(page, email);
}

async function provision(page, buttonName) {
  await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page
    .getByRole("button", { name: buttonName })
    .click()
    .catch(() => {});
  await page
    .waitForFunction(() => document.body.innerText.includes("Account set up"), null, {
      timeout: 45000,
    })
    .catch(() => {});
}

// --- Adult flow: Class 11 + Science -> Future Achievers ---
const adultEmail = `onboard.adult.${stamp}@example.com`;
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));
await register(page, adultEmail, "adult-learner");
await provision(page, /Adult learner account/i);
await page.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1500);
await page.screenshot({ path: `${outDir}/onboarding-step1-adult.png`, fullPage: true });
await page.getByRole("button", { name: /^Next$/i }).click();
await page.waitForTimeout(2000);
await page
  .getByRole("radio", { name: "11", exact: true })
  .click()
  .catch(async () => {
    await page.locator("button", { hasText: /^11$/ }).first().click();
  });
await page.getByRole("button", { name: /^Next$/i }).click();
await page.waitForTimeout(2000);
await page
  .getByRole("button", { name: /Science/i })
  .first()
  .click()
  .catch(() => {});
await page.getByRole("button", { name: /^Next$/i }).click();
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /^Next$/i }).click();
await page.waitForTimeout(2000);
await page
  .getByRole("button", { name: /Complete onboarding/i })
  .click()
  .catch(() => {});
await page
  .waitForFunction(() => document.body.innerText.includes("Future Achievers"), null, {
    timeout: 45000,
  })
  .catch(() => {});
let body = await page.locator("body").innerText();
report(
  "adult onboarding completes with Future Achievers (Class 11)",
  /Future Achievers/.test(body),
);
await page.screenshot({ path: `${outDir}/onboarding-adult-complete.png`, fullPage: true });

// --- Guardian flow: parent creates learner, grants, onboards Class 2 ---
const parentEmail = `onboard.parent.${stamp}@example.com`;
const ctx2 = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const pp = await ctx2.newPage();
await register(pp, parentEmail, "parent");
await provision(pp, /Parent \/ guardian account/i);
await pp.goto(`${base}/en/parent`, { waitUntil: "domcontentloaded" });
await pp.waitForLoadState("networkidle").catch(() => {});
await pp.waitForTimeout(1500);
await pp.fill("#parent-learner-name", "Onboarding Learner Drive");
await pp.getByRole("button", { name: /Create learner profile/i }).click();
await pp
  .waitForFunction(() => document.body.innerText.includes("Pending verification"), null, {
    timeout: 45000,
  })
  .catch(() => {});
await pp
  .getByRole("button", { name: /Synthetic verify/i })
  .click()
  .catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Pending consent"), null, {
    timeout: 45000,
  })
  .catch(() => {});
await pp
  .getByRole("button", { name: /Grant consent/i })
  .click()
  .catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Consent granted"), null, {
    timeout: 45000,
  })
  .catch(() => {});
await pp.waitForTimeout(1500);

await pp.goto(`${base}/en/onboarding`, { waitUntil: "domcontentloaded" });
await pp.waitForLoadState("networkidle").catch(() => {});
await pp.waitForTimeout(1800);
await pp.getByRole("button", { name: /^Next$/i }).click();
await pp.waitForTimeout(2000);
await pp
  .getByRole("radio", { name: "2", exact: true })
  .click()
  .catch(async () => {
    await pp.locator("button", { hasText: /^2$/ }).first().click();
  });
await pp.getByRole("button", { name: /^Next$/i }).click();
await pp.waitForTimeout(2000);
await pp.getByRole("button", { name: /^Next$/i }).click();
await pp.waitForTimeout(2000);
await pp.getByRole("button", { name: /^Next$/i }).click();
await pp.waitForTimeout(2000);
await pp
  .getByRole("button", { name: /Complete onboarding/i })
  .click()
  .catch(() => {});
await pp
  .waitForFunction(() => document.body.innerText.includes("Little Explorers"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await pp.locator("body").innerText();
report(
  "guardian onboarding completes with Little Explorers (Class 2)",
  /Little Explorers/.test(body),
);
await pp.screenshot({ path: `${outDir}/onboarding-guardian-complete.png`, fullPage: true });

// --- Overflow at 320 on onboarding (completed summary + HI) ---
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
