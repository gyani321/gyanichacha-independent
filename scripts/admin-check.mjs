// Browser + CLI drive of Phase 5A admin flows (emulator only).
// Usage: node scripts/admin-check.mjs [baseUrl] [outDir]
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5a";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const KEY = "demo-api-key";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stamp = Date.now();
const password = "correct-horse-9";
const adminEmail = `admin.drive.${stamp}@example.com`;
const studentEmail = `admin.student.${stamp}@example.com`;

await mkdir(outDir, { recursive: true });
const results = [];
function report(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function rest(path, body) {
  const res = await fetch(`${AUTH}/${path}?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function makeVerifiedUser(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", {
    email,
    password,
    returnSecureToken: true,
  });
  await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken: signed.idToken,
  });
  const listRes = await fetch(`${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`);
  if (listRes.ok) {
    const data = await listRes.json();
    const match = [...(data.oobCodes || [])].reverse().find((e) => e.email === email);
    if (match?.oobCode) {
      await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: match.oobCode });
    }
  }
  return rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
}

function runBootstrap(email, role) {
  const out = execFileSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["run", "admin:bootstrap", "--", "--email", email, "--role", role],
    // Windows: spawning .cmd shims requires a shell (EINVAL otherwise).
    { cwd: root, encoding: "utf8", timeout: 120000, shell: process.platform === "win32" },
  );
  return out;
}

const browser = await chromium.launch({ executablePath: exe, headless: true });

// 1) Bootstrap via CLI (idempotent x2)
try {
  await makeVerifiedUser(adminEmail);
  const first = runBootstrap(adminEmail, "super-admin");
  report("bootstrap promotes designated identity", /Bootstrapped/.test(first));
  const second = runBootstrap(adminEmail, "super-admin");
  report("bootstrap is idempotent", /Bootstrapped/.test(second));
} catch (e) {
  report("bootstrap CLI", false, String(e?.stdout || e).slice(0, 300));
}

// 2) Admin UI
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 160)));
await page.goto(`${base}/en/admin/login`, { waitUntil: "domcontentloaded" });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1000);
await page.fill("#login-email", adminEmail);
await page.fill("#login-password", password);
await page.click('button[type="submit"]');
await page
  .waitForFunction(() => /learner accounts/i.test(document.body.innerText), null, {
    timeout: 45000,
  })
  .catch(() => {});
let body = await page.locator("body").innerText();
report(
  "admin overview loads for super-admin",
  /super-admin/.test(body) && /learner accounts/i.test(body),
);
await page.screenshot({ path: `${outDir}/admin-overview-desktop.png`, fullPage: true });

await page.goto(`${base}/en/admin/users`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
body = await page.locator("body").innerText();
report(
  "user directory lists accounts without emails",
  body.includes("super-admin") && !body.includes("@example.com"),
);
await page.screenshot({ path: `${outDir}/admin-users-desktop.png`, fullPage: true });

await page.goto(`${base}/en/admin/audit-logs`, { waitUntil: "domcontentloaded" });
await page
  .waitForFunction(() => document.body.innerText.includes("admin_bootstrapped"), null, {
    timeout: 45000,
  })
  .catch(() => {});
body = await page.locator("body").innerText();
report("audit log shows bootstrap action", /admin_bootstrapped/.test(body));
await page.screenshot({ path: `${outDir}/admin-audit-desktop.png`, fullPage: true });

// 3) Student denial
await makeVerifiedUser(studentEmail);
const sctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const sp = await sctx.newPage();
await sp.goto(`${base}/en/admin/login`, { waitUntil: "domcontentloaded" });
await sp.waitForLoadState("networkidle").catch(() => {});
await sp.waitForTimeout(1000);
await sp.fill("#login-email", studentEmail);
await sp.fill("#login-password", password);
await sp.click('button[type="submit"]');
await sp.waitForTimeout(3000);
await sp.goto(`${base}/en/admin`, { waitUntil: "domcontentloaded" });
await sp.waitForTimeout(2500);
body = await sp.locator("body").innerText();
report("student denied admin area", /does not have administrator permission/i.test(body));
await sp.screenshot({ path: `${outDir}/admin-denied-mobile.png`, fullPage: true });
const overflow = await sp.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("admin denied mobile no overflow", overflow <= 0, `overflow=${overflow}px`);

// 4) Admin mobile overview overflow
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/en/admin`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
const overflow2 = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
report("admin overview mobile no overflow", overflow2 <= 0, `overflow=${overflow2}px`);
await page.screenshot({ path: `${outDir}/admin-overview-mobile.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
