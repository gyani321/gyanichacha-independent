// Development diagnostics check: opens /en/dev/firebase, waits for the
// browser probe to settle, prints the reported statuses and optionally
// saves a screenshot. Usage:
//   node scripts/probe-check.mjs <baseUrl> [screenshotPath]
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const shot = process.argv[3];
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
await page.goto(`${base}/en/dev/firebase`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page
  .waitForFunction(
    () =>
      document.body.innerText.includes("permission denied") ||
      document.body.innerText.includes("request succeeded") ||
      document.body.innerText.includes("Request failed") ||
      document.body.innerText.includes("requestOutcome"),
    null,
    { timeout: 30000 },
  )
  .catch(() => {});
await page.waitForTimeout(1500);

const text = await page.evaluate(() => document.body.innerText);
const lines = text
  .split("\n")
  .map((l) => l.trim())
  .filter((l) =>
    /mode|project|initialization|Storage|Functions|Analytics|probe|permission|Request|succeeded|reachable/i.test(
      l,
    ),
  );
console.log(lines.join("\n"));

if (shot) {
  await mkdir(dirname(shot), { recursive: true });
  await page.screenshot({ path: shot, fullPage: true });
  console.log("screenshot:", shot);
}
await browser.close();
