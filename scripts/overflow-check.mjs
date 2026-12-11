// Browser overflow audit: for each route/width/locale, report elements
// whose bounding box extends beyond the viewport (document scrollWidth > clientWidth).
// Usage: node scripts/overflow-check.mjs [baseUrl]
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const widths = [320, 360, 390, 430, 768, 1024, 1440];
const routes = [
  "/en",
  "/hi",
  "/en/preview",
  "/hi/preview",
  "/en/preview/class/1",
  "/en/preview/class/6",
  "/en/preview/class/7",
  "/en/preview/class/10",
  "/hi/preview/class/1",
  "/hi/preview/class/6",
  "/hi/preview/class/7",
  "/hi/preview/class/10",
];
const only390 = process.argv.includes("--390");
const browser = await chromium.launch({ executablePath: exe, headless: true });
let failures = 0;
for (const route of routes) {
  for (const w of only390 ? [390] : widths) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    await page.goto(base + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(500);
    const report = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const offenders = [];
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
          // skip elements inside an intentionally scrollable ancestor
          let p = el.parentElement;
          let scrollable = false;
          while (p) {
            const cs = getComputedStyle(p);
            if (cs.overflowX === "auto" || cs.overflowX === "scroll" || cs.overflowX === "hidden") {
              scrollable = true;
              break;
            }
            p = p.parentElement;
          }
          if (!scrollable)
            offenders.push({
              tag: el.tagName,
              cls: (el.className.baseVal ?? el.className ?? "").toString().slice(0, 110),
              right: Math.round(r.right),
              width: Math.round(r.width),
              text: (el.textContent ?? "").trim().slice(0, 50),
            });
          if (offenders.length >= 12) break;
        }
      }
      return {
        vw,
        scrollWidth: document.documentElement.scrollWidth,
        bodyScroll: document.body.scrollWidth,
        offenders,
      };
    });
    const bad = report.scrollWidth > report.vw || report.offenders.length > 0;
    if (bad) failures++;
    console.log(
      `${bad ? "FAIL" : "ok  "} ${route} @${w} vw=${report.vw} scrollW=${report.scrollWidth}` +
        (report.offenders.length
          ? "\n  " +
            report.offenders
              .map((o) => `${o.tag}.${o.cls} right=${o.right} w=${o.width} "${o.text}"`)
              .join("\n  ")
          : ""),
    );
    await page.close();
  }
}
await browser.close();
console.log(failures ? `\n${failures} overflow failures` : "\nNO OVERFLOW");
process.exit(failures ? 1 : 0);
