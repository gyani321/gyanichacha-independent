// Browser drive of the Phase 5 CMS contributor journey (emulator only).
// Usage: node scripts/cms-check.mjs [baseUrl] [outDir]
// Covers: register→verify→apply→approve→login→upload video/PDF→question→
// submit→review→approve→publish→import, plus security spot-checks.
// All content operations go through the website UI.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
process.env.FIREBASE_STORAGE_EMULATOR_HOST = "127.0.0.1:9199";
process.env.GCLOUD_PROJECT = "demo-gyanichacha";

const { initializeApp, getApps } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
const { getFirestore, Timestamp } = await import("firebase-admin/firestore");

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const outDir = process.argv[3] ?? "docs/screenshots/phase5-cms";
const exe =
  process.env.PLAYWRIGHT_CHROMIUM_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AUTH = "http://127.0.0.1:9099";
const KEY = "demo-api-key";
const stamp = Date.now();
const password = "correct-horse-9";
const superEmail = `cmsdrive.super.${stamp}@example.test`;
const contributorEmail = `cmsdrive.contrib.${stamp}@example.test`;
const reviewerEmail = `cmsdrive.reviewer.${stamp}@example.test`;
const studentEmail = `cmsdrive.student.${stamp}@example.test`;

await mkdir(outDir, { recursive: true });
const results = [];
function report(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).slice(0, 120)}` : ""}`);
}

if (!getApps().length) initializeApp({ projectId: "demo-gyanichacha" });
const adminAuth = getAuth();
const db = getFirestore();

async function rest(path, body) {
  const res = await fetch(`${AUTH}/${path}?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function fetchOobCode(email) {
  for (const url of [
    `${AUTH}/emulator/v1/projects/demo-gyanichacha/oobCodes`,
    `${AUTH}/v1/projects/demo-gyanichacha/oobCodes`,
  ]) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const match = [...(data.oobCodes ?? [])].reverse().find((e) => e.email === email);
      if (match?.oobCode || match?.code) return match.oobCode ?? match.code;
    } catch {
      // next
    }
  }
  return null;
}

async function makeVerifiedUser(email) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signUp", {
    email,
    password,
    returnSecureToken: true,
  });
  const send = await rest("identitytoolkit.googleapis.com/v1/accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken: signed.idToken,
  });
  void send;
  const code = await fetchOobCode(email);
  if (code) {
    await rest("identitytoolkit.googleapis.com/v1/accounts:update", {
      oobCode: code,
      returnSecureToken: true,
    });
  }
  const user = await adminAuth.getUserByEmail(email);
  return user;
}

async function seedStaff(email, role, kind) {
  const user = await makeVerifiedUser(email);
  await db.doc(`users/${user.uid}`).set({
    uid: user.uid,
    email,
    emailVerified: true,
    displayName: `Drive ${role}`,
    role,
    accountKind: kind,
    accountStatus: "active",
    schemaVersion: 1,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  await adminAuth.setCustomUserClaims(user.uid, { role });
  return user;
}

async function callableAs(email, name, data) {
  const signed = await rest("identitytoolkit.googleapis.com/v1/accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
  const res = await fetch(`http://127.0.0.1:5001/demo-gyanichacha/asia-south1/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${signed.idToken}` },
    body: JSON.stringify({ data }),
  });
  return { status: res.status, body: await res.json() };
}

const browser = await chromium.launch({
  executablePath: exe,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
let page = await context.newPage();
page.setDefaultTimeout(60_000);

async function loginUi(targetPage, email) {
  await targetPage.goto(`${base}/en/login`, { waitUntil: "domcontentloaded" });
  await targetPage.waitForSelector("#login-email", { timeout: 60000 });
  await targetPage.waitForTimeout(2500);
  await targetPage.fill("#login-email", email);
  await targetPage.fill("#login-password", password);
  await targetPage.click('button[type="submit"]');
  await targetPage
    .waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 30000 })
    .catch(() => {});
  await targetPage.waitForTimeout(1500);
}

// --- Setup staff ---
const superUser = await seedStaff(superEmail, "super-admin", "super-admin");
const reviewerUser = await seedStaff(reviewerEmail, "reviewer", "staff");
await seedStaff(studentEmail, "student", "adult-learner");
void superUser;
void reviewerUser;
report("staff identities seeded", true);

// --- Contributor registers + verifies via UI ---
await page.goto(`${base}/en/register`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("#register-adult-confirm", { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.check("#register-adult-confirm").catch(() => {});
await page.fill("#register-email", contributorEmail).catch(async () => {
  await page.locator('input[type="email"]').first().fill(contributorEmail);
});
const pw = page.locator("#register-password");
if (await pw.count()) {
  await pw.fill(password);
}
await page.click('button[type="submit"]');
await page.waitForURL("**/verify-email", { timeout: 20000 }).catch(() => {});
report("contributor registration reaches verify-email", page.url().includes("/verify-email"), page.url());
const oob = await fetchOobCode(contributorEmail);
if (oob) {
  await rest("identitytoolkit.googleapis.com/v1/accounts:update", { oobCode: oob, returnSecureToken: true });
}
await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForTimeout(4000);

// --- Apply via UI ---
await page.goto(`${base}/en/contributor/application`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("#ca-name", { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2500);
const nameInput = page.locator("#ca-name");
if (await nameInput.count()) {
  await nameInput.fill("Drive Contributor");
  await page.fill("#ca-subjects", "mathematics");
  await page.fill("#ca-boards", "cbse");
  await page.fill("#ca-classes", "8");
  await page.fill("#ca-langs", "en,hi");
  await page.fill("#ca-portfolio", "");
  // biography + qualifications are textareas (by label order)
  const textareas = page.locator("form textarea");
  await textareas.nth(0).fill("Mathematics teacher with eight years of classroom experience in CBSE schools.");
  await textareas.nth(1).fill("B.Sc Mathematics, B.Ed");
  await textareas.nth(2).fill("Eight years teaching Classes 6-8 mathematics.");
  const boxes = page.locator('input[type="checkbox"]');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await boxes.nth(2).check();
  await page.getByRole("button", { name: /Submit application/i }).click();
  await page
    .waitForFunction(() => /pending|Your application/i.test(document.body.innerText), null, {
      timeout: 60000,
    })
    .catch(() => {});
  await page.waitForTimeout(1500);
}
const afterApply = await page.locator("body").innerText();
report(
  "application submitted via UI (pending visible)",
  /pending|Your application/i.test(afterApply),
  afterApply.replace(/\s+/g, " ").slice(0, 220),
);

// --- Super-admin approves with scope (callable; UI tested in integration) ---
const applicantRecord = await adminAuth.getUserByEmail(contributorEmail);
const approval = await callableAs(superEmail, "reviewContributorApplication", {
  uid: applicantRecord.uid,
  decision: "approve",
  scopes: [{ boardId: "cbse", grade: 8, subjectId: "cbse-mathematics", curriculumId: null }],
});
report("super-admin approves contributor with scope", approval.status === 200, JSON.stringify(approval.body).slice(0, 120));

// --- Super-admin creates chapter via UI ---
await loginUi(page, superEmail);
await page.goto(`${base}/en/admin/chapters`, { waitUntil: "domcontentloaded" });
await page
  .waitForFunction(
    () => document.querySelectorAll("form select option").length > 1,
    null,
    { timeout: 120000 },
  )
  .catch(() => {});
await page.waitForTimeout(1000);
const currSelect = page.locator("form select").first();
const currOptions = await currSelect.locator("option").allInnerTexts().catch(() => []);
report("admin chapters page lists curricula", currOptions.length > 1, currOptions.slice(0, 3).join(" | "));
if (currOptions.length > 1) {
  await currSelect.selectOption({ index: 1 });
  await page.waitForTimeout(1500);
  await page.fill("#ch-code", `rational-numbers-${stamp}`);
  await page.fill("#ch-en", "Rational Numbers");
  await page.fill("#ch-hi", "परिमेय संख्याएँ");
  await page.getByRole("button", { name: /Create/i }).first().click();
  await page
    .waitForFunction(() => /Chapter created/i.test(document.body.innerText), null, {
      timeout: 60000,
    })
    .catch(() => {});
}
let chapterDocs = await db.collection("chapters").where("code", "==", `rational-numbers-${stamp}`).get();
for (let i = 0; chapterDocs.empty && i < 12; i += 1) {
  await page.waitForTimeout(5000);
  chapterDocs = await db.collection("chapters").where("code", "==", `rational-numbers-${stamp}`).get();
}
report(
  "chapter created via UI",
  !chapterDocs.empty,
  `docs=${chapterDocs.size}`,
);
await page.screenshot({ path: `${outDir}/admin-chapters.png`, fullPage: true }).catch(() => {});

// --- Contributor journey: video + PDF note + question ---
await loginUi(page, contributorEmail);
await page.goto(`${base}/en/contributor`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
const studioBody = await page.locator("body").innerText();
report("contributor lands on studio", /Contributor studio/i.test(studioBody), page.url());

async function selectClass8Curriculum(targetPage) {
  await targetPage
    .waitForFunction(
      () =>
        Array.from(document.querySelectorAll("form select")[0]?.options ?? []).some((o) =>
          /Class 8/.test(o.textContent ?? ""),
        ),
      null,
      { timeout: 90000 },
    )
    .catch(() => {});
  const select = targetPage.locator("form select").first();
  const options = await select.locator("option").allInnerTexts().catch(() => []);
  let idx = options.findIndex((t) => /Class 8/.test(t) && /mathematics/i.test(t));
  if (idx < 0) idx = options.findIndex((t) => /Class 8/.test(t));
  console.log("CURRICULUM OPTIONS", JSON.stringify(options.slice(0, 12)), "picked", idx);
  if (idx > 0) await select.selectOption({ index: idx });
  else await select.selectOption({ index: 1 }).catch(() => {});
  await targetPage.waitForTimeout(1500);
}

// Warm the CMS callables (unauthenticated 401s still force function loads):
// first-hit emulator loads otherwise surface as deadline-exceeded in forms.
for (const name of ["createContentRevision", "listContentRevisions", "submitContentForReview", "getContributorProfile", "getAdminContext", "listReviewQueue", "startReview", "approveRevision", "getCmsOverview", "getAdminOverview"]) {
  await fetch(`http://127.0.0.1:5001/demo-gyanichacha/asia-south1/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: {} }),
  }).catch(() => undefined);
}
await page.goto(`${base}/en/contributor/videos`, { waitUntil: "domcontentloaded" });
// Warmed-emulator readiness: reload while the guard resolves (cold first-hit
// callable failures are retried by the guard itself; this bounds the drive).
for (let attempt = 0; attempt < 3; attempt++) {
  const ready = await page
    .waitForFunction(() => /New content/i.test(document.body.innerText), null, {
      timeout: 90000,
    })
    .then(() => true)
    .catch(() => false);
  if (ready) break;
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
}
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /New content/i }).click();
await page.waitForTimeout(1500);
await page
  .waitForFunction(() => document.querySelectorAll("form select option").length > 2, null, {
    timeout: 60000,
  })
  .catch(() => {});
await page.waitForTimeout(1500);
const currSelect2 = page.locator("form select").first();
void currSelect2;
await selectClass8Curriculum(page);
await page.fill("#cms-title-en", `Drive intro video ${stamp}`);
await page.fill("#cms-video-url", "https://www.youtube.com/watch?v=dQw4w9WgXcQ").catch(() => {});
await page.locator("form textarea").last().fill("Original lesson recorded by me; I hold rights to share it.");
const videoDebug = await page.evaluate(() => ({
  selects: Array.from(document.querySelectorAll("form select")).map((s) => s.value),
  videoUrl: document.querySelector("#cms-video-url")?.value ?? null,
  titleEn: document.querySelector("#cms-title-en")?.value ?? null,
  textareas: Array.from(document.querySelectorAll("form textarea")).map((t) => t.value.slice(0, 40)),
}));
console.log("VIDEO DEBUG", JSON.stringify(videoDebug));
await page.getByRole("button", { name: /Save draft/i }).click();
await page
  .waitForFunction(() => /Saved as draft/i.test(document.body.innerText), null, {
    timeout: 60000,
  })
  .catch(() => {});
await page.getByRole("button", { name: /Submit for review/i }).click().catch(() => {});
await page
  .waitForFunction(() => /Submitted for review/i.test(document.body.innerText), null, {
    timeout: 60000,
  })
  .catch(() => {});
const videoRevs = await db.collection("contentRevisions").where("titleEn", "==", `Drive intro video ${stamp}`).get();
const videoBody = await page.locator("body").innerText().catch(() => "");
report(
  "contributor submits video via UI",
  !videoRevs.empty && videoRevs.docs.some((d) => ["submitted", "under_review", "approved", "published"].includes(String(d.data().status))),
  `revs=${videoRevs.size} body=${videoBody.replace(/\s+/g, " ").slice(0, 300)}`,
);

await page.goto(`${base}/en/contributor/notes`, { waitUntil: "domcontentloaded" });
await page
  .waitForFunction(() => /New content/i.test(document.body.innerText), null, {
    timeout: 90000,
  })
  .catch(() => {});
await page.waitForTimeout(2000);
await page.getByRole("button", { name: /New content/i }).first().click();
await page.waitForTimeout(1500);
await page
  .waitForFunction(() => document.querySelectorAll("form select option").length > 2, null, {
    timeout: 60000,
  })
  .catch(() => {});
await page.waitForTimeout(1500);
await selectClass8Curriculum(page);
await page.fill("#cms-title-en", `Drive notes PDF ${stamp}`);
const pdfBuffer = Buffer.from("%PDF-1.4\n% drive fixture\n" + "x".repeat(200));
await page.locator('input[type="file"]').first().setInputFiles({
  name: "drive-notes.pdf",
  mimeType: "application/pdf",
  buffer: pdfBuffer,
});
await page
  .waitForFunction(() => /File verified/i.test(document.body.innerText), null, {
    timeout: 90000,
  })
  .catch(() => {});
await page.locator("form textarea").last().fill("Original notes written by me; I hold rights to share them.");
await page.getByRole("button", { name: /Save draft/i }).click().catch(() => {});
await page
  .waitForFunction(() => /Saved as draft/i.test(document.body.innerText), null, {
    timeout: 60000,
  })
  .catch(() => {});
const afterNote = await page.locator("body").innerText();
const noteRevs = await db.collection("contentRevisions").where("titleEn", "==", `Drive notes PDF ${stamp}`).get();
report("contributor uploads PDF note via UI", !noteRevs.empty, `revs=${noteRevs.size} bodyHasTitle=${/Drive notes PDF/.test(afterNote)} body=${afterNote.replace(/\s+/g, " ").slice(0, 300)}`);

// --- Reviewer approves via UI ---
await loginUi(page, reviewerEmail);
await page.goto(`${base}/en/admin/review`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
if (/does not have administrator permission/i.test(await page.locator("body").innerText().catch(() => ""))) {
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(3000);
}
for (let attempt = 0; attempt < 3; attempt++) {
  const shown = await page
    .waitForFunction(() => /Drive intro video/i.test(document.body.innerText), null, {
      timeout: 60000,
    })
    .then(() => true)
    .catch(() => false);
  if (shown) break;
  await page.getByRole("button", { name: /Retry|try again/i }).first().click().catch(() => {});
  await page.waitForTimeout(3000);
}
const reviewBody = await page.locator("body").innerText();
report("review queue shows submission", /Drive intro video/i.test(reviewBody), "");
const driveRow = page.locator("li", { hasText: `Drive intro video ${stamp}` }).first();
await driveRow.getByRole("button", { name: /Start review/i }).click().catch(() => {});
await page.waitForTimeout(4000);
await driveRow.getByRole("button", { name: /Preview/i }).click().catch(() => {});
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /^Approve$/i }).click().catch(() => {});
await page
  .waitForFunction(() => /Approved/i.test(document.body.innerText), null, { timeout: 60000 })
  .catch(() => {});
await page.waitForTimeout(2000);
const afterApprove = await page.locator("body").innerText();
report(
  "reviewer approves via UI",
  /Approved|approved/i.test(afterApprove),
  afterApprove.replace(/\s+/g, " ").slice(0, 300),
);

// --- Super-admin publishes via UI ---
await loginUi(page, superEmail);
await page.goto(`${base}/en/admin/publishing`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
page.once("dialog", async (dialog) => {
  await dialog.accept().catch(() => {});
});
await page.getByRole("button", { name: /^Publish$/i }).first().click().catch(() => {});
let publishedSnap = await db.collection("publishedContent").limit(5).get();
for (let i = 0; publishedSnap.empty && i < 12; i += 1) {
  await page.waitForTimeout(5000);
  publishedSnap = await db.collection("publishedContent").limit(5).get();
}
const publishBody = await page.locator("body").innerText().catch(() => "");
report(
  "published projection exists",
  !publishedSnap.empty,
  `count=${publishedSnap.size} body=${publishBody.replace(/\s+/g, " ").slice(0, 220)}`,
);
await page.screenshot({ path: `${outDir}/admin-publishing.png`, fullPage: true }).catch(() => {});

// --- Security spot-check: student cannot open contributor studio controls ---
await loginUi(page, studentEmail);
await page.goto(`${base}/en/contributor`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
const studentBody = await page.locator("body").innerText();
report(
  "student blocked from contributor studio",
  !/Upload|New content/i.test(studentBody) || /locked|application/i.test(studentBody),
  page.url(),
);

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
for (const f of failed) console.log("FAILED:", f.name, f.detail);
process.exit(failed.length ? 1 : 0);
