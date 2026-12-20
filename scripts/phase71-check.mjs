import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { chromium } from "playwright-core";

const projectId = "demo-gyanichacha";
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
assert.equal(process.env.GCLOUD_PROJECT, projectId);
initializeApp({ projectId });
const db = getFirestore(),
  auth = getAuth(),
  base = "http://127.0.0.1:3001",
  stamp = Date.now(),
  password = "local-only-71!";
const authBase = "http://127.0.0.1:9099";
const now = Timestamp.now();
async function account(role) {
  const email = `p71.${role}.${stamp}@example.test`;
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  if (role !== "student") {
    await auth.setCustomUserClaims(uid, { role });
    await db
      .doc("users/" + uid)
      .create({
        uid,
        email,
        role,
        emailVerified: true,
        displayName: "Synthetic staff",
        accountStatus: "active",
        accountKind: role,
        adminScopes: [],
        mfaEnabled: false,
        authProviders: ["password"],
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
      });
  }
  const { idToken } = await fetch(
    authBase + "/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  ).then((r) => r.json());
  assert(idToken);
  return { uid, email, idToken };
}
const editor = await account("editor"),
  admin = await account("super-admin"),
  student = await account("student");
async function call(user, name, data = {}, expected = 200) {
  const response = await fetch(base + "/api/backend/" + name, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(user ? { authorization: "Bearer " + user.idToken } : {}),
    },
    body: JSON.stringify({ data }),
  });
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  const body = await response.json();
  assert.equal(response.status, expected, name + " " + JSON.stringify(body.error));
  return body.result;
}
await call(null, "listLeaderboard", {}, 401);
await call({ idToken: "invalid" }, "getGamificationSummary", {}, 401);
await call(student, "requestAccountProvisioning", {
  accountType: "adult-learner",
  adultConfirmed: true,
});
await call(student, "completeOnboarding", {
  profile: {
    learningProgram: "school",
    boardId: "cbse",
    grade: 6,
    streamId: null,
    interfaceLanguage: "en",
    contentLanguages: ["en"],
    learningPreferences: [],
  },
});
await call(student, "listAdminAssessments", {}, 403);
await call(student, "listAdminAttempts", {}, 403);
await call(student, "getGamificationSummary");
await call(student, "listMyAttempts");
await call(student, "listLeaderboard", { grade: 7 }, 403);
const cid = "verify-" + stamp,
  title = "Release " + stamp;
const common = { createdAt: now, updatedAt: now, schemaVersion: 1 };
await db
  .doc("curricula/" + cid)
  .create({
    ...common,
    boardId: "cbse",
    grade: 6,
    streamId: null,
    subjectIds: ["mathematics"],
    status: "published",
    visibility: "public",
    title: { en: title },
    titleEn: title,
    academicYear: "2026-2027",
    version: "1",
  });
const subject = db.doc("subjects/mathematics");
if (!(await subject.get()).exists)
  await subject.create({
    ...common,
    boardId: "cbse",
    name: { en: "Mathematics" },
    nameEn: "Mathematics",
    slug: "mathematics",
    order: 1,
    status: "published",
    visibility: "public",
  });
const refs = [];
for (const [type, text] of [
  ["numerical", "What is half of ten?"],
  ["short_answer", "Explain one half."],
]) {
  const contentId = cid + "-" + type,
    revisionId = contentId + "-r1";
  const item = {
    ...common,
    contentId,
    revisionId,
    type: "question",
    questionType: type,
    titleEn: text,
    statementEn: text,
    options: [],
    suggestedMarks: 1,
    language: "en",
    curriculumId: cid,
    subjectId: "mathematics",
    chapterId: null,
    topicId: null,
    status: "published",
    contributorUid: editor.uid,
    revisionNumber: 1,
    approvedBy: admin.uid,
    publishedBy: admin.uid,
    publishedAt: now,
  };
  await db.doc("contentRevisions/" + revisionId).create(item);
  await db.doc("publishedContent/" + contentId).create({ ...item, boardId: "cbse", grade: 6 });
  await db
    .doc("questionKeys/" + revisionId)
    .create({
      revisionId,
      ...(type === "numerical"
        ? { acceptedNumeric: 5, tolerance: 0 }
        : { modelAnswer: "PRIVATE-MODEL-KEY" }),
    });
  refs.push({ contentId, revisionId, marks: 1 });
}
for (const [path, method] of [
  ["questionKeys/" + refs[0].revisionId, "GET"],
  ["learnerState/" + student.uid, "PATCH"],
]) {
  const response = await fetch(
    "http://127.0.0.1:8080/v1/projects/" + projectId + "/databases/(default)/documents/" + path,
    {
      method,
      headers: { authorization: "Bearer " + student.idToken, "content-type": "application/json" },
      ...(method === "PATCH" ? { body: '{"fields":{"coinBalance":{"integerValue":"1"}}}' } : {}),
    },
  );
  assert.equal(response.status, 403, "deny-all " + method);
}
console.log("PASS token checks, private caching, role denials, direct read and write denied");
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-background-networking"],
});
let page;
const violations = [];
const errors = [];
async function login(user, path) {
  await page?.context().close();
  page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(18000);
  page.on("pageerror", (e) => errors.push([new URL(page.url()).pathname, e.message.slice(0, 130)]));
  page.on("console", (m) => {
    if (m.text().includes("Content Security Policy")) violations.push(m.text().slice(0, 110));
  });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (url.pathname.startsWith("/local-auth/")) {
      const reply = await route.fetch({
        url: authBase + url.pathname.slice(11) + url.search,
        maxRedirects: 0,
      });
      return route.fulfill({ response: reply });
    }
    return route.continue();
  });
  // Local test routing only. Preserve CSP and send every operation to the real Next handler.
  await page.addInitScript(() => {
    const send = window.fetch.bind(window);
    window.fetch = (resource, init) => {
      const url = new URL(
        resource instanceof Request ? resource.url : String(resource),
        location.href,
      );
      if (url.origin === "http://127.0.0.1:9099")
        return send("/local-auth" + url.pathname + url.search, init);
      if (url.origin === "http://127.0.0.1:5001")
        return send("/api/backend/" + url.pathname.split("/").pop(), init);
      return send(resource, init);
    };
  });
  page.on("response", (r) => {
    if (r.url().includes("/api/backend/") && r.status() >= 400)
      console.log(r.status(), r.url().split("/").pop());
  });
  const res = await page.goto(base + "/en/login");
  const csp = res.headers()["content-security-policy"];
  assert.match(csp, /connect-src 'self'/);
  assert(!csp.includes("127.0.0.1"));
  await page.waitForTimeout(1000);
  await page.fill("#login-email", user.email);
  await page.fill("#login-password", password);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"), { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("load");
  await page.waitForTimeout(900);
  const loaded = await page.goto(base + "/en/" + path);
  assert.equal(loaded.headers()["content-security-policy"], csp);
}
const button = (name) => page.getByRole("button", { name, exact: true });
const responseFor = (name) => page.waitForResponse((r) => r.url().endsWith("/api/backend/" + name));
try {
  await login(editor, "admin/assessments");
  const form = page
    .locator("section")
    .filter({ has: button("Create assessment") })
    .last();
  await form.locator("input").first().fill(title);
  await form.locator("select").nth(1).selectOption(cid);
  await form.locator("select").nth(2).selectOption("mathematics");
  await form.locator("input[type=number]").nth(1).fill("10");
  for (const [text, marks] of [
    ["What is half of ten?", "2"],
    ["Explain one half.", "3"],
  ]) {
    const row = form.locator("li").filter({ hasText: text });
    await row.locator("input[type=checkbox]").check();
    await row.locator("input[type=number]").fill(marks);
  }
  const draft = responseFor("createAssessment");
  await button("Create assessment").click();
  const created = await (await draft).json();
  assert(created.result?.assessmentId, JSON.stringify(created.error));
  const assessmentId = created.result.assessmentId,
    ref = db.doc("assessments/" + assessmentId);
  assert.equal((await ref.get()).get("timeLimitSec"), 600);
  await call(editor, "publishAssessment", { assessmentId }, 403);
  await call(
    editor,
    "createAssessment",
    {
      titleEn: "Scope test",
      kind: "practice",
      curriculumId: cid,
      subjectId: "mathematics",
      passPercent: 60,
      questions: [{ ...refs[0], revisionId: "unpublished" }],
    },
    400,
  );
  console.log("PASS editor creates timed draft and cannot publish");
  await login(admin, "admin/assessments");
  const publish = responseFor("publishAssessment");
  await page
    .locator("tr")
    .filter({ hasText: title })
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  assert.equal((await publish).status(), 200);
  assert.equal((await ref.get()).get("publishedBy"), admin.uid);
  console.log("PASS separate authorized publisher");
  await login(student, "assessments");
  const start = responseFor("startAssessment");
  await page
    .locator('a[href*="' + assessmentId + '"]')
    .first()
    .click();
  const started = await (await start).json();
  assert(
    !/modelAnswer|correctAnswer|acceptedNumeric|PRIVATE-MODEL-KEY/.test(JSON.stringify(started)),
  );
  const attemptId = started.result.attemptId;
  for (let i = 1; i <= 2; i++) {
    await page
      .getByText("Question " + i + " of 2", { exact: true })
      .first()
      .waitFor();
    const numeric = page.locator("main input[type=number]");
    if (await numeric.count()) await numeric.fill("5");
    else await page.locator("main input[type=text]").fill("One of two equal parts");
    if (i === 1) await button("Next").click();
  }
  await button("Submit assessment").click();
  await button("Submit").click();
  await page.locator("#assess-result-title").waitFor();
  assert.match(await page.innerText("main"), /2 \/ 2/);
  console.log("PASS key isolation and objective score");
  await login(admin, "admin/assessments");
  await page
    .locator("tr")
    .filter({ hasText: attemptId })
    .getByRole("button", { name: "View" })
    .click();
  await page
    .getByText(/One of two equal parts/)
    .first()
    .waitFor();
  await page.locator("section[aria-labelledby=assess-admin-attempts] input[type=number]").fill("2");
  const grading = responseFor("gradeSubjectiveAnswer");
  await button("Grade subjective").click();
  assert.equal((await grading).status(), 200);
  console.log("PASS inspected attempt and graded short answer");
  await login(student, "assessments/" + assessmentId + "?attemptId=" + attemptId);
  await page.locator("#assess-result-title").waitFor();
  const result = await page.innerText("main");
  assert.match(result, /4 \/ 5/);
  assert.match(result, /80%/);
  assert.match(result, /Passed/i);
  assert.deepEqual(violations, []);
  assert.deepEqual(errors, []);
  console.log("PASS final student result 4/5 80% passed, production CSP");
  await call(admin, "archiveAssessment", { assessmentId,reason:"End of test" });
  console.log("PASS archive");
} catch (e) {
  console.log(
    page?.url(),
    (await page?.innerText("body").catch(() => ""))?.slice(-790),
    violations,
  );
  throw e;
} finally {
  await browser.close();
}
