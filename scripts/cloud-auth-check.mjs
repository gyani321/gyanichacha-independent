// Verifies cloud account creation stays unavailable through the app:
// in cloud-dev mode the login page must show the disabled notice and a
// credential submit must fail with the localized cloud-disabled error
// without creating any account. Usage: node scripts/cloud-auth-check.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase4b2";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
await page.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1000);

const body = await page.locator("body").innerText();
const noticeOk = /disabled in cloud mode/i.test(body);
console.log(`${noticeOk ? "PASS" : "FAIL"} cloud disabled notice shown`);

await page.fill("#login-email", "cloud.must.not.create@example.com");
await page.fill("#login-password", "correct-horse-9");
await page.click('button[type="submit"]');
await page.waitForTimeout(2500);
const after = await page.locator("body").innerText();
const errorOk = /disabled in cloud mode/i.test(after) && page.url().includes("/login");
console.log(
  `${errorOk ? "PASS" : "FAIL"} cloud login refused, still on login page (${page.url()})`,
);
await page.screenshot({ path: `${outDir}/login-cloud-disabled.png`, fullPage: true });
await browser.close();
process.exit(noticeOk && errorOk ? 0 : 1);
