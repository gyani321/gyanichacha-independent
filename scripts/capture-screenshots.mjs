// Captures Phase 3.1 review screenshots (homepage + all four dashboard
// themes, desktop and mobile) after hydration, fonts and animations settle.
// Reduced-motion emulation keeps float/ping animations still in captures.
// Usage: node scripts/capture-screenshots.mjs [baseUrl] [outDir]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase3-refined";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const shots = [
  { route: "/en", name: "landing-en-desktop", viewport: { width: 1440, height: 1000 } },
  { route: "/en", name: "landing-en-mobile", viewport: { width: 390, height: 844 } },
  { route: "/hi", name: "landing-hi-mobile", viewport: { width: 390, height: 844 } },
  {
    route: "/en/preview",
    name: "preview-index-en-desktop",
    viewport: { width: 1440, height: 1000 },
  },
  {
    route: "/en/preview/class/1",
    name: "preview-class-1-little-desktop",
    viewport: { width: 1440, height: 1000 },
  },
  {
    route: "/en/preview/class/1",
    name: "preview-class-1-little-mobile",
    viewport: { width: 390, height: 844 },
  },
  {
    route: "/en/preview/class/6",
    name: "preview-class-6-young-desktop",
    viewport: { width: 1440, height: 1000 },
  },
  {
    route: "/en/preview/class/6",
    name: "preview-class-6-young-mobile",
    viewport: { width: 390, height: 844 },
  },
  {
    route: "/hi/preview/class/6",
    name: "preview-class-6-young-hi-mobile",
    viewport: { width: 390, height: 844 },
  },
  {
    route: "/en/preview/class/7",
    name: "preview-class-7-champions-desktop",
    viewport: { width: 1440, height: 1000 },
  },
  {
    route: "/en/preview/class/7",
    name: "preview-class-7-champions-mobile",
    viewport: { width: 390, height: 844 },
  },
  {
    route: "/en/preview/class/10",
    name: "preview-class-10-achievers-desktop",
    viewport: { width: 1440, height: 1000 },
  },
  {
    route: "/en/preview/class/10",
    name: "preview-class-10-achievers-mobile",
    viewport: { width: 390, height: 844 },
  },
];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: exe, headless: true });

for (const shot of shots) {
  const context = await browser.newContext({
    viewport: shot.viewport,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(base + shot.route, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(900);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const file = `${outDir}/${shot.name}.png`;
  await page.screenshot({ path: file, fullPage: true });
  console.log(`${overflow > 0 ? "OVERFLOW " + overflow + "px " : "ok "}${shot.route} -> ${file}`);
  await context.close();
}

await browser.close();
console.log("Screenshots saved to", outDir);
