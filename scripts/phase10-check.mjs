import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
// Run only after phase73-check on a disposable local emulator pair.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { randomUUID as uuid } from "node:crypto";
assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
initializeApp({ projectId: "demo-gyanichacha" });
const db = getFirestore(),
  auth = getAuth(),
  tokens = new Map();
const admin = "admin73@example.test",
  student = "learner6@example.test",
  other = "learner2@example.test";
const uid = (await auth.getUserByEmail(student)).uid;
const scope = { boardId: "cbse", grade: 6, subjectId: "mathematics", curriculumId: "cbse-class-6" };
const context = {
  subjectId: scope.subjectId,
  curriculumId: scope.curriculumId,
  chapterId: "fractions",
  topicId: "equivalent",
  language: "en",
};
let requests = 0;
async function call(name, data = {}, email = admin, expected = 200) {
  if (!tokens.has(email)) {
    const r = await fetch(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
      {
        method: "POST",
        headers: { connection:"close","content-type": "application/json" },
        body: JSON.stringify({ email, password: "correct-horse-9", returnSecureToken: true }),
      },
    );
    const { idToken } = await r.json();
    assert(idToken);
    tokens.set(email, idToken);
  }
  // Pace the fixture, leaving the real 180/minute transport limit intact.
  if (requests && requests % 140 === 0) await delay(60500 - (Date.now() % 60000));
  requests++;
  const res = await fetch("http://127.0.0.1:3001/api/backend/" + name, {
    method: "POST",
    headers: { connection:"close","content-type": "application/json", authorization: "Bearer " + tokens.get(email) },
    body: JSON.stringify({ data }),
  });
  const body = await res.json();
  if (expected === 0) return res.status;
  assert.equal(res.status, expected, name + " " + requests + " " + JSON.stringify(body.error));
  return body.result;
}
const create = (data, email = admin, status, requestId = uuid()) =>
  call("createContentRevision", { requestId, ...data }, email, status);
const detail = (revisionId, email = admin, status) =>
  call("getContentRevision", { revisionId }, email, status);
const publish = (revisionId, email = admin, status, expectedVersion) =>
  call(
    "publishRevision",
    { revisionId, ...(expectedVersion ? { expectedVersion } : {}) },
    email,
    status,
  );
const own = "I created and own the examples in this material.";
const lesson = {
  ...context,
  type: "lesson",
  titleEn: "Equivalent fractions in daily life",
  ownershipDeclaration: own,
  blocks: [
    {
      type: "paragraph",
      text: "One half and two quarters are equivalent: 1/2 = 2/4. Fold a sheet into equal parts.",
    },
  ],
};
const a = await create(lesson);
await publish(a.revisionId, admin, 200, (await detail(a.revisionId)).revision.version);

const insight = (data, status, email = student) => call("studentInsights", data, email, status);
const view = (filter = { period: "week" }) => insight({ op: "view", locale: "en", filter });
const inbox = (data = {}, status, email = student) =>
  call("learningInbox", { action: "list", ...data }, email, status);
const manage = (data, status, email = admin) => call("reportingAdmin", data, email, status);
const { range, local, shift } = await import("../functions/lib/modules/reporting/model.js");
const { execute, mockEmail, template } = await import("../functions/lib/modules/reporting/jobs.js");
const now = Date.now(),
  today = local(now, "Asia/Kolkata").day;
const week = range({ period: "weekly" }, today),
  month = range({ period: "monthly" }, today);
const when = (d) => Timestamp.fromMillis(d === today ? now : Date.parse(d + "T06:00Z"));
const at = when(today);
const api = process.env.PHASE10_ONLY !== "browser";
if (api) {
  const empty = await view();
  assert.equal(empty.summary.average, null);
  assert.equal(empty.summary.seconds, null);
  assert.equal(empty.total, 1);
  await insight({ op: "view", locale: "en", filter: {}, learnerId: uid }, 403, other);
  const user=db.doc("users/"+uid);
  await user.update({adultConfirmed:false});
  await insight({op:"history"},403);
  await user.update({adultConfirmed:true});
  await manage({ op: "run", confirm: true }, 403, student);
  await manage({ op: "run", confirm: false }, 400);
  await manage({ op: "summary", filter: {} }, 403, student);
  console.log("PASS empty states, student ownership, admin guard and confirmation");
}
const prefs = (await insight({ op: "preferences" })).prefs;
const save = {
  ...prefs,
  email: true,
  weekly: true,
  monthly: true,
  lessons: 4,
  practice: 3,
  minutes: 25,
  at: "00:00",
  quietStart: "00:00",
  quietEnd: "00:00",
  reminders: "daily",
  assessment: true,
};
await insight({ op: "preferences", save });
const progress = async (item, done) =>
  db.doc("learningProgress/" + uid + "_" + item.contentId).set({
    learnerProfileId: uid,
    publishedRevisionId: item.revisionId,
    contentId: item.contentId,
    ...scope,
    ...context,
    lastAccessedAt: at,
    state: done ? "completed" : "in_progress",
    completedAt: done ? when(done) : null,
    completedRevisionId: done ? item.revisionId : null,
  });
await progress(a, week.to);
for (const [i, titleEn] of [
  "Compare fractions",
  "Fractions on a number line",
  "Sharing equally",
].entries()) {
  const item = await create({ ...lesson, titleEn });
  await publish(item.revisionId, admin, 200, (await detail(item.revisionId)).revision.version);
  await progress(item, [null, month.from, today][i]);
}
const academicScope = { ...scope, ...context };
const exam = db.doc("assessments/report-test");
await db
  .doc("publishedContent/fixture-q")
  .set({ type: "question", revisionId: "fixture-r1", ...academicScope });
await exam.set({
  ...academicScope,
  revisionId: "report-test-r1",
  status: "published",
  publishedAt: at,
  titleEn: "Fraction practice",
  questions: [{ contentId: "fixture-q", revisionId: "fixture-r1" }],
});
const fixture = async (day, percent, i, status = "submitted", resultsMode = "full") => {
  await db.doc("assessmentAttempts/report-" + i).set({
    profileId: uid,
    assessmentId: exam.id,
    assessmentRevisionId: "report-test-r1",
    academicScope,
    status,
    startedAt: when(day),
    submittedAt: when(day),
    gradingRules: { resultsMode },
    grading: {
      percent,
      pendingManual: status === "pending_manual",
      answers: ["PRIVATE_SENTINEL"],
    },
    reportingOutcomes: ["incorrect", "incorrect", "correct", "correct", "incorrect"].map(
      (status) => ({ topicId: "equivalent", status }),
    ),
  });
};
for (const [i, d] of [
  today,
  week.to,
  shift(week.to, -1),
  week.previous.to,
  month.from,
  month.previous.to,
].entries()) {
  await fixture(d, [85, 80, 60, 70, 75, 65][i], i);
  await db.doc("studyIntervals/demo-" + i).set({
    ...academicScope,
    profileId: uid,
    stamp: when(d).toMillis(),
    days: { [d]: 900 + i * 60 },
  });
}
await fixture(today, 100, "manual", "pending_manual");
await fixture(today, 100, "hidden", "submitted", "none");
await db.doc("xpEvents/report-test").set({ profileId: uid, xp: 15, coins: 3, createdAt: at });
await db.doc("achievements/report-test").set({ profileId: uid, earnedAt: at });
await db.doc("learnerState/" + uid).set({ currentStreak: 3 }, { merge: true });
const generate = (kind, locale = "en", requestId = uuid()) =>
  insight({ op: "generate", kind, locale, filter: { period: "month" }, requestId });
const reqId = uuid(),
  { report } = await generate("weekly", "en", reqId);
const monthly = await generate("monthly");
const read = () => insight({ op: "read", report });
if (api) {
  const live = db.doc("publishedContent/" + a.contentId),
    rev = db.doc("contentRevisions/" + a.revisionId),
    control = db.doc("contentControls/" + a.contentId);
  const day = await view({
    period: "today",
    subject: "mathematics",
    topic: "equivalent",
    chapter: "fractions",
  });
  assert.equal(day.summary.graded, 1);
  assert.equal(day.summary.average, 85);
  assert.equal(day.summary.pending, 1);
  assert.equal(day.summary.lessons, 1);
  assert.equal(day.summary.seconds, 900);
  assert.equal(day.performance[0].average, 85);
  assert.equal(day.areas[0].accuracy, 40);
  assert.equal(day.suggestions.find((s) => s.reason === "revise").missed, 3);
  assert.equal(new Set(day.suggestions.map(s=>s.href)).size,day.suggestions.length);
  assert.equal(day.xp, 15);
  assert.equal(day.coins, 3);
  assert.equal(day.badges, 1);
  assert.equal((await view({ period: "today", subject: "other" })).summary.attempts, 0);
  assert(!JSON.stringify(day).includes("PRIVATE_SENTINEL"));
  const sessionId = uuid(),
    pulse = (sequence) =>
      call(
        "recordStudySession",
        { seconds: 30, pulse: { sequence, contentId: a.contentId, session: sessionId } },
        student,
      );
  await pulse(0);
  await db.doc("studyIntervals/" + uid + "_" + sessionId).update({ stamp: now - 31000 });
  await db.doc("learnerState/" + uid).update({ lastPulseMs: now - 31000 });
  await Promise.all([pulse(1), pulse(1)]);
  assert.equal((await view({ period: "today" })).summary.seconds, 930);
  console.log(
    "PASS dates, subject/topic, release, grading, outcomes, recommendations, rewards, pulse replay",
  );
  assert.equal((await generate("weekly", "en", reqId)).report, report);
  const original = await read();
  assert.equal(original.summary.summary.average, 70);
  assert.equal(original.summary.previous.average, 70);
  assert.equal(original.summary.summary.seconds, 1980);
  assert(!JSON.stringify(original).includes(uid));
  assert(!JSON.stringify(original).includes("report-test-r1"));
  assert.equal(
    (await insight({ op: "read", report: monthly.report })).summary.period.from,
    month.from,
  );
  const custom = await generate("custom", "hi");
  await insight({ op: "delete", report: custom.report });
  await insight({ op: "read", report: custom.report }, 403);
  await insight({ op: "read", report }, 403, other);
  await insight({ op: "share", report }, 403);
  await exam.update({ revisionId: "report-test-r2" });
  assert.equal((await view({ period: "weekly" })).summary.average, 70);
  assert(!(await read()).summary.suggestions.some((s) => s.reason === "practice"));
  await exam.update({ revisionId: "report-test-r1" });
  await fixture(week.to, 100, 1);
  assert.deepEqual(await read(), original);
  await fixture(week.to, 80, 1);
  console.log(
    "PASS immutable weekly, monthly, on demand, historical grades, export projection and ownership",
  );
  const parent = "guardian10@example.test";
  const { uid: guardianUid } = await auth.createUser({
    email: parent,
    emailVerified: true,
    password: "correct-horse-9",
  });
  await db.doc("users/" + guardianUid).set({
    ...(await db.doc("users/" + uid).get()).data(),
    uid: guardianUid,
    email: parent,
    role: "parent",
    accountKind: "guardian",
  });
  await db.doc("studentProfiles/" + uid).update({ status: "active", guardianUid });
  const consent = db.doc("consents/consent_" + uid),
    link = db.doc("parentLinks/" + guardianUid + "_" + uid);
  await link.set({
    parentUid: guardianUid,
    studentUid: uid,
    status: "active",
    permissions: { viewProgress: true },
    relationship: "guardian",
    consentId: consent.id,
  });
  await insight({ op: "share", report }, 403);
  await consent.set({
    subjectUid: uid,
    guardianUid,
    consentType: "platform_use",
    verificationMethod: "synthetic_emulator_fixture",
    verificationReference: "synthetic-emulator:" + uid,
    grantedAt: at,
    status: "granted",
    expiresAt: Timestamp.fromMillis(now + 86400000),
  });
  const share = async () => ({ op: "redeem", report, ...(await insight({ op: "share", report })) });
  const access = await share();
  const ref = db.doc("progressReports/" + report);
  assert(!JSON.stringify((await ref.get()).data()).includes(access.token));
  await insight(access, 403, other);
  await insight({ ...access, report: monthly.report }, 403, parent);
  assert.deepEqual(await insight(access, 200, parent), original);
  await consent.update({ expiresAt: Timestamp.fromMillis(now - 1) });
  await insight(access, 403, parent);
  await consent.update({ expiresAt: Timestamp.fromMillis(now + 86400000) });
  await consent.update({ withdrawnAt: at });
  await insight(access, 403, parent);
  await consent.update({ withdrawnAt: null });
  await link.update({ status: "revoked" });
  await insight(access, 403, parent);
  await link.update({ status: "active" });
  await ref.update({ "share.expires": now - 1 });
  await insight(access, 403, parent);
  const fresh = await share();
  await insight({ op: "revoke", report });
  await insight(fresh, 403, parent);
  console.log(
    "PASS verified guardian, consent, scoped token digest, forwarding, expiry, revocation",
  );

  const list = await inbox();
  assert(list.unread > 5 && list.more);
  assert.deepEqual(await inbox(), list);
  assert((await inbox({ page: 1 })).items.every((e) => !list.items.some((i) => i.key === e.key)));
  const material = (await inbox({ category: "materials" })).items.find(
    (e) => e.title === lesson.titleEn,
  );
  const { key } = material;
  assert.equal((await inbox({ action: "read", key })).unread, list.unread - 1);
  assert.equal((await inbox({ action: "unread", key })).unread, list.unread);
  assert.equal((await inbox({ action: "open", key })).href, "/learn/" + a.contentId);
  await inbox({ action: "open", key }, 403, other);
  await control.set({ hold: true }, { merge: true });
  await inbox({ action: "open", key }, 403);
  assert(!(await read()).summary.suggestions.some((s) => s.title === lesson.titleEn));
  await control.set({ hold: false }, { merge: true });
  await rev.update({ status: "archived" });
  await inbox({ action: "open", key }, 403);
  await rev.update({ status: "published" });
  await live.update({ accessPolicy: { premium: true, coins: null, badgeId: null } });
  await inbox({ action: "open", key }, 403);
  assert.equal((await view()).total, 3);
  await live.update({ accessPolicy: null });
  assert.equal((await view()).partial, true);
  await inbox({ action: "open", key }, 403);
  await live.update({ accessPolicy: { premium: false, coins: null, badgeId: null } });
  assert.equal((await inbox({ action: "all" })).unread, 0);
  await inbox({ action: "dismiss", key });
  await inbox({ action: "open", key }, 403);
  await insight({ op: "preferences", save: { ...save, categories: [] } });
  assert.equal((await inbox()).items.length, 0);
  await insight({ op: "preferences", save });
  assert((await inbox({ category: "reminders" })).items.length);
  console.log(
    "PASS paging, categories, read/unread, dismiss, ownership, replay, hold, archive, premium, reminders",
  );
  const announcement = {
    op: "announce",
    confirm: true,
    board: "cbse",
    grade: 6,
    en: "Review the new learning materials",
    hi: "नई अध्ययन सामग्री देखें",
    requestId: uuid(),
  };
  await manage({ ...announcement, en: "<script>" }, 400);
  await manage(announcement);
  await manage(announcement);
  assert.equal((await inbox({ category: "announcements" })).items.length, 1);
  assert.equal((await inbox({ category: "announcements" }, 200, other)).items.length, 0);
  const summary = await manage({
    op: "summary",
    filter: { period: "week" },
    board: "cbse",
    grade: 6,
  });
  assert(!JSON.stringify(summary).includes(uid));
  assert(summary.local);
  assert.equal(summary.participants, 1);
  assert.equal(summary.learnersActive, 1);
  await manage({ op: "settings", save: { ...summary.policy, weekly: false, categories: [] } });
  await insight({ op: "read", report }, 403);
  assert.equal((await inbox()).items.length, 0);
  await manage({ op: "settings", save: summary.policy });
  const expired = db.doc("progressReports/expired-fixture");
  await expired.set({
    ...(await ref.get()).data(),
    created: now - 100 * 86400000,
    expires: now - 1,
  });
  await insight({ op: "read", report: expired.id }, 403);
  const oldNotice = db.doc("notifications/old-fixture");
  await oldNotice.set({
    learning: true,
    uid,
    createdAt: Timestamp.fromMillis(now - 181 * 86400000),
  });
  const run = () => manage({ op: "run", confirm: true });
  await run();
  await run();
  assert.equal((await expired.get()).exists, false);
  assert.equal((await oldNotice.get()).exists, false);
  assert((await db.doc("assessmentAttempts/report-0").get()).exists);
  console.log("PASS settings gates, expiry and cleanup preserve grades");
  const mail = await db.collection("reportMail").get();
  assert(mail.size >= 2 && mail.docs.every((r) => r.get("state") === "simulated"));
  assert.equal(
    (await db.collection("progressReports").where("profileId", "==", uid).get()).size,
    4,
  );
  await assert.rejects(mockEmail.send(template("account", "en"), "invalid", "sample"));
  let work = 0;
  const job = () =>
    execute("concurrency", "test", now, async () => {
      work++;
      await delay(25);
      return "done";
    });
  await Promise.all([job(), job()]);
  assert.equal(work, 1);
  const fail = (t) =>
    execute(
      "retry",
      "test",
      now,
      async () => {
        throw Error("fixture");
      },
      now + t,
    );
  for (const [t, state] of [
    [0, "waiting"],
    [1, "skipped"],
    [60001, "waiting"],
    [180002, "failed"],
    [500000, "skipped"],
  ])
    assert.equal(await fail(t), state);
  console.log(
    "PASS admin privacy, scoped announcements, isolated mail, retry, leases and idempotent jobs",
  );
}
if (process.env.PHASE10_ONLY !== "api") {
  const base = "http://127.0.0.1:3001",
    dir = process.env.P11_REPORTS ? "docs/screenshots/phase-11/reports" : "docs/screenshots/phase-10";
  await mkdir(dir, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-background-networking"],
  });
  const errors = [];
  async function session(email, prefix) {
    const page = await browser.newPage({
      viewport: { width: 1360, height: 980 },
      bypassCSP: true,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(18000);
    page.on("pageerror", (e) => errors.push(e.name));
    page.on("dialog", (d) => d.accept());
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort();
      if (url.port !== "5001") return route.continue();
      const op = url.pathname.split("/").pop();
      const headers = {
        "access-control-allow-origin": base,
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "content-type": "application/json",
      };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const r = await fetch(base + "/api/backend/" + op, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: req.headers().authorization ?? "",
        },
        body: req.postData(),
      });
      const body = await r.text();

      if (!r.ok) {
        errors.push(op + " " + r.status);
        console.log("Backend status", op, r.status);
      }
      await route.fulfill({ status: r.status, headers, body });
    });
    await login(page, email, prefix);
    return page;
  }
  async function login(page, email = "admin73@example.test", prefix = "admin/") {
    await page.goto(base + "/en/" + prefix + "login");
    await page.waitForTimeout(850);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill("correct-horse-9");
    await page.locator("button[type=submit]").first().click();
    await page.waitForURL((url) => !url.pathname.endsWith("/login"));
  }

  async function capture(page, name) {
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(400);
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      name + " overflow",
    );
    await page.screenshot({
      path: dir + "/" + name + ".png",
      animations: "disabled",
      fullPage: true,
    });
    console.log("PASS", name);
  }

  async function panel(page, id, name) {
    const el = page.locator("#" + id);
    await el.waitFor();
    await el.screenshot({ path: dir + "/" + name + ".png", animations: "disabled" });
    console.log("PASS", name);
  }
  async function pdf(page, locale) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /PDF/ }).click();
    const file = ".playwright/" + locale + "-report.pdf";
    await (await download).saveAs(file);
    const fs = await import("node:fs/promises");
    const buffer = await fs.readFile(file);
    assert(buffer.toString("ascii", 0, 5) === "%PDF-");
    if(process.env.P11_REPORTS){
      const print=await page.pdf({tagged:true,format:"A4"});
      assert(print.includes("/ToUnicode")&&print.includes("/StructTreeRoot"));
      console.log("PASS print PDF Unicode mapping and structure tree");
    }
    const b = buffer.toString("latin1");
    assert(b.includes("%%EOF") && b.includes("/Image"));
    const start = buffer.indexOf(Buffer.from([255, 216]));
    const end = buffer.indexOf(Buffer.from([255, 217]), start);
    assert(start > 0 && end > start);
    await fs.writeFile(".playwright/" + locale + "-report.jpg", buffer.subarray(start, end + 2));
    const xref = Number(b.match(/startxref\s+(\d+)/)[1]);
    assert.equal(b.slice(xref, xref + 4), "xref");
    console.log("PASS download", locale, buffer.length);
  }
  try {
    const page = await session(student, "");
    await page.goto(base + "/en/performance");
    await page.locator("#recommendations").waitFor();
    await capture(page, "01-analytics");
    await panel(page, "subjects", "02-subjects");
    await panel(page, "activity", "03-activity");
    await panel(page, "recommendations", "04-recommendations");
    await page.goto(base + "/en/reports");
    async function reportPage(kind, title, name) {
      await page.locator("button[value=" + kind + "]").click();
      await page.locator("#report-sheet h1").filter({ hasText: title }).waitFor();
      await panel(page, "report-sheet", name);
    }
    await reportPage("weekly", "Weekly", "05-weekly");
    await pdf(page, "en");
    await reportPage("monthly", "Monthly", "06-monthly");
    await page.emulateMedia({ media: "print" });
    await capture(page, "07-print");
    await page.pdf({ format: "A4", path: ".playwright/monthly-print.pdf", printBackground: true });
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "/hi/reports");
    await reportPage("monthly", "मासिक", "08-hindi");
    await capture(page, "08-mobile");
    await pdf(page, "hi");
    await page.goto(base + "/hi/performance");
    await page.locator("#subjects").waitFor();
    await capture(page, "08-mobile-performance");
    await page.setViewportSize({ width: 1360, height: 980 });
    await page.goto(base + "/en/notifications");
    await page.locator("h1").filter({ hasText: "unread" }).waitFor();
    await capture(page, "09-notifications");
    await page.goto(base + "/en/goals");
    await page.locator("#preferences").waitFor();
    await capture(page, "10-goals");
    await panel(page, "preferences", "11-preferences");
    await page.close();
    const manager = await session(admin, "admin/");
    await manager.goto(base + "/en/admin/reporting");
    await manager.locator("#management").waitFor();
    await capture(manager, "12-admin");
    await panel(manager, "management", "13-management");
    await panel(manager, "operations", "14-operations");
    assert.deepEqual(errors, []);
    console.log("PASS browser and export");
  } finally {
    await browser.close();
  }
}
