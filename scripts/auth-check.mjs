// Browser drive of the Phase 4B.2 auth flows against the local dev server
// (emulator mode) + Firebase Auth Emulator. Best-effort Google popup step is
// reported, not fatal. Usage: node scripts/auth-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase4b2";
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
const email = `adult.tester.${stamp}@example.com`;
const password = "correct-horse-9";

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));

// --- Register ---
await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/register-en-desktop.png`, fullPage: true });
await page.check("#register-adult-confirm");
await page.fill("#register-name", "Adult Tester");
await page.fill("#register-email", email);
await page.fill("#register-password", password);
await page.click('button[type="submit"]');
await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
report("register redirects to verify-email", page.url().includes("/verify-email"), page.url());
await page.screenshot({ path: `${outDir}/verify-en-desktop.png`, fullPage: true });

// --- Resend cooldown ---
const resendButton = page.getByRole("button", { name: /Resend verification email/ });
await resendButton.click().catch((e) => report("resend click", false, String(e).slice(0, 120)));
await page.waitForTimeout(800);
const bodyAfterResend = await page.locator("body").innerText();
report(
  "resend cooldown shown",
  /Resend in \d+s/.test(bodyAfterResend),
  (bodyAfterResend.match(/Resend in \d+s/) || [""])[0],
);

// --- Apply verification via emulator oobCode (best effort) ---
let verified = false;
try {
  const list = await page.evaluate(async () => {
    const urls = [
      "http://127.0.0.1:9099/emulator/v1/projects/demo-gyanichacha/oobCodes",
      "http://127.0.0.1:9099/v1/projects/demo-gyanichacha/oobCodes",
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (res.ok) return await res.text();
      } catch {
        /* try next */
      }
    }
    return null;
  });
  let code = null;
  if (list) {
    const parsed = JSON.parse(list);
    const entries = parsed.oobCodes || parsed.codes || [];
    const match = [...entries]
      .reverse()
      .find((e) => e.email === email && (!e.type || /verify/i.test(e.type)));
    code = match?.oobCode || match?.code || null;
  }
  if (code) {
    await page.goto(
      `http://127.0.0.1:9099/emulator/action?mode=verifyEmail&oobCode=${code}&apiKey=demo-api-key&lang=en&continueUrl=${encodeURIComponent(base + "/en/account")}`,
      {
        waitUntil: "domcontentloaded",
      },
    );
    await page.waitForTimeout(1200);
    const verifyBtn = page.getByRole("button", { name: /verify/i }).first();
    if (await verifyBtn.isVisible().catch(() => false)) {
      await verifyBtn.click().catch(() => {});
      await page.waitForTimeout(1200);
    }
    verified = true;
    report("emulator verification link applied", true);
  } else {
    report("emulator verification link applied", false, "oobCode endpoint unavailable");
  }
} catch (e) {
  report("emulator verification link applied", false, String(e).slice(0, 160));
}

// --- Refresh status + account ---
await page.goto(`${base}/en/verify-email`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
await page
  .getByRole("button", { name: /check again/i })
  .click()
  .catch(() => {});
await page.waitForTimeout(3000);
const bodyVerify = await page.locator("body").innerText();
report(
  "verify check routes onward after verification (5J.5)",
  verified &&
    (/verified/i.test(bodyVerify) ||
      /onboarding|dashboard|account/.test(page.url())),
  page.url(),
);
await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const accountBody = await page.locator("body").innerText();
report("account shows email", accountBody.includes(email));
report("account shows verified badge", /Verified/.test(accountBody));
await page.screenshot({ path: `${outDir}/account-en-desktop.png`, fullPage: true });

// --- Persistence across reload ---
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const afterReload = await page.locator("body").innerText();
report("session persists across reload", afterReload.includes(email));

// --- Logout + guard ---
await page.getByRole("button", { name: /Log out/i }).click();
await page.waitForTimeout(1500);
await page.goto(`${base}/en/account`, { waitUntil: "domcontentloaded" });
await page.waitForURL("**/login", { timeout: 15000 }).catch(() => {});
report(
  "unauthenticated account access redirects to login",
  page.url().includes("/login"),
  page.url(),
);

// --- Wrong password generic error ---
await page.fill("#login-email", email);
await page.fill("#login-password", "wrong-password-1");
await page.click('button[type="submit"]');
await page.waitForTimeout(2000);
const wrongBody = await page.locator("body").innerText();
report("wrong password shows generic error", /incorrect/i.test(wrongBody));

// --- Correct login ---
await page.fill("#login-password", password);
await page.click('button[type="submit"]');
// Post-login routing resolves server account state first (Phase 5B.1C);
// emulator cold-start callables can take several seconds, so assert
// arrival with a bounded wait instead of a fixed sleep.
await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30000 }).catch(() => {});
report(
  "login reaches account or onboarding (auto-provisioned student)",
  page.url().includes("/account") || page.url().includes("/onboarding"),
  page.url(),
);

// --- Google popup (best effort) ---
try {
  await page.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const popupPromise = page.waitForEvent("popup", { timeout: 8000 });
  await page.getByRole("button", { name: /Continue with Google/i }).click();
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded").catch(() => {});
  await popup.waitForTimeout(2000);
  const popupText = await popup
    .locator("body")
    .innerText()
    .catch(() => "");
  report(
    "google popup opened (emulator chooser)",
    popupText.length > 0,
    popupText.slice(0, 80).replace(/\n/g, " "),
  );
  // Fake Google account creation on the emulator chooser: "Add new account"
  // then auto-generated user information, then submit.
  await popup
    .getByRole("button", { name: /Add new account/i })
    .click()
    .catch(() => {});
  await popup.waitForTimeout(1000);
  await popup
    .getByRole("button", { name: /Auto-generate/i })
    .click()
    .catch(() => {});
  await popup.waitForTimeout(600);
  await popup
    .getByRole("button", { name: /Sign in with Google/i })
    .click()
    .catch(() => {});
  await page.waitForURL("**/account", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const afterGoogle = await page.locator("body").innerText();
  report(
    "google sign-in completed",
    /account|onboarding|dashboard/.test(page.url()) || /Your account/.test(afterGoogle),
    page.url(),
  );
  await page
    .screenshot({ path: `${outDir}/account-google-desktop.png`, fullPage: true })
    .catch(() => {});
} catch (e) {
  report("google sign-in completed", false, String(e).slice(0, 160));
}

// --- Forgot password generic confirmation (fresh signed-out context) ---
const forgotContext = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page2 = await forgotContext.newPage();
await page2.goto(`${base}/en/forgot-password`, { waitUntil: "domcontentloaded" });
await page2.waitForLoadState("networkidle").catch(() => {});
await page2.waitForTimeout(1200);
await page2.fill("#forgot-email", email);
await page2.click('button[type="submit"]');
await page2.waitForTimeout(2000);
const forgotBody = await page2.locator("body").innerText();
report(
  "forgot shows generic sent confirmation",
  /reset link is on its way/i.test(forgotBody),
  forgotBody.slice(0, 200).replace(/\s+/g, " "),
);
await page2.screenshot({ path: `${outDir}/forgot-en-desktop.png`, fullPage: true });

// --- Mobile + Hindi screenshots ---
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const mp = await mobile.newPage();
await mp.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(900);
await mp.screenshot({ path: `${outDir}/login-en-mobile.png`, fullPage: true });
const overflowMobile = await mp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("login mobile no overflow", overflowMobile <= 0, `overflow=${overflowMobile}px`);
await mp.goto(`${base}/hi/login`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(900);
await mp.screenshot({ path: `${outDir}/login-hi-mobile.png`, fullPage: true });
const overflowHi = await mp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("login HI mobile no overflow", overflowHi <= 0, `overflow=${overflowHi}px`);
await mp.goto(`${base}/hi/register`, { waitUntil: "domcontentloaded" });
await mp.waitForTimeout(900);
await mp.screenshot({ path: `${outDir}/register-hi-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
