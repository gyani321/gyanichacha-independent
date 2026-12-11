// Document-overflow check for auth routes at 320/390/desktop, EN+HI.
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const routes = [
  "/en/login",
  "/hi/login",
  "/en/register",
  "/hi/register",
  "/en/forgot-password",
  "/en/verify-email",
  "/en/account",
];
const widths = [320, 390, 1280];

const browser = await chromium.launch({ executablePath: exe, headless: true });
let failures = 0;
for (const route of routes) {
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(700);
    const result = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    const bad = result.scrollWidth > result.clientWidth;
    if (bad) failures++;
    console.log(
      `${bad ? "FAIL" : "ok  "} ${route} @${width} scrollW=${result.scrollWidth} clientW=${result.clientWidth}`,
    );
    await page.close();
  }
}
await browser.close();
console.log(failures ? `${failures} failures` : "NO OVERFLOW");
process.exit(failures ? 1 : 0);
