import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

// Real local Next handler, Auth and Firestore. Never contact the hosted project.
assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
initializeApp({ projectId: "demo-gyanichacha" });
const db = getFirestore();
const learner = "learner2@example.test";
const uid = (await getAuth().getUserByEmail(learner)).uid;
await db.doc("studentProfiles/" + uid).update({ grade: 6 });
const writers = await db.collection("users").where("displayName", "==", "Demo Writer").get();
const writer = writers.docs[0];
const profile = (await db.doc("contributorProfiles/" + writer.id).get()).data();
await db.doc("contributorApplications/" + writer.id).set({
  uid: writer.id,
  displayName: "Demo Writer",
  email: "writer@example.test",
  status: "approved",
  scopes: profile.scopes,
  subjectsExpertise: ["Mathematics"],
  preferredClasses: [6],
  biography: "Contributor for practical mathematics lessons and exercises.",
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
});
const base = "http://127.0.0.1:3001";
const dir = "docs/screenshots/phase-08-3";
await mkdir(dir, { recursive: true });
await mkdir(".playwright", { recursive: true });
const desktop = { width: 1360, height: 950 },
  mobile = { width: 390, height: 844 };
const title = "Equivalent fractions in everyday life";
const introduction =
  "One half and two quarters cover the same area. Fold a paper strip in half, then fold it again to see why.";
const partial = "Example 1. A recipe needs half a cup of milk.";
const complete =
  partial +
  " Use two quarter-cups to measure the same amount. Try it yourself. How many eighths make one half?";
const reportText = "Please add a diagram to the recipe example to show how the cups compare.";
const studio = "/en/admin/content-studio";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-background-networking"],
});
let loseCreateReply = false,
  lostCreateReply = false,
  interrupt = false,
  interrupted = false,
  dismiss = false;
const dialogs = [],
  errors = [];
const button = (el, name) => el.getByRole("button", { name, exact: true });
const text = (el, s) => el.getByText(s, { exact: true });
const click = async (el, name) => button(el, name).click();
async function openPage({ slowStudentShell = false } = {}) {
  const page = await browser.newPage({
    bypassCSP: true,
    viewport: desktop,
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(16000);
  page.on("pageerror", (e) => {
    errors.push(e.message.slice(0, 180));
    console.log("Page error", new URL(page.url()).pathname, errors.at(-1));
  });
  page.on("dialog", async (d) => {
    dialogs.push(d.message());
    if (dismiss) {
      dismiss = false;
      return d.dismiss();
    }
    await d.accept(
      d.type() === "prompt" ? "Check the practice example before republishing." : undefined,
    );
  });
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort();
    // Delay the student navigation bundle once. Persisted auth can otherwise
    // race the initial server-rendered initials on a slow connection.
    if (
      slowStudentShell &&
      url.port === "3001" &&
      page.url().includes("/learn/") &&
      url.pathname.startsWith("/_next/static/chunks/") &&
      url.pathname.endsWith(".js")
    ) {
      const response = await route.fetch({ maxRedirects: 0 });
      const chunk = await response.text();
      if (slowStudentShell && chunk.includes("navSubjects") && chunk.includes("brandTagline")) {
        slowStudentShell = false;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        console.log("Delayed student navigation for hydration check");
      }
      return route.fulfill({ response });
    }
    if (url.port !== "5001") return route.continue();
    const op = url.pathname.split("/").pop();
    const headers = {
      "access-control-allow-origin": base,
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "content-type": "application/json",
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (interrupt && op === "updateContentRevision") {
      interrupted = true;
      interrupt = false;
      return route.abort("failed");
    }
    const r = await fetch(base + "/api/backend/" + op, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: req.headers().authorization ?? "",
      },
      body: req.postData(),
    });
    const body = await r.text();
    if (loseCreateReply && op === "createContentRevision" && r.ok) {
      loseCreateReply = false;
      lostCreateReply = true;
      return route.abort("failed");
    }
    if (!r.ok) {
      const message = [op, r.status, JSON.parse(body).error?.status].join(" ");
      errors.push(message);
      console.log("Backend", message);
    }
    await route.fulfill({ status: r.status, headers, body });
  });
  return page;
}
async function shot(page, name, focus) {
  if (focus) {
    await focus.waitFor();
    await focus.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    name + " horizontal overflow",
  );
  if (process.env.PHASE83_CAPTURE_ASSESSMENTS_ONLY === "true" && !/^(20|21)-/.test(name)) return;
  await page.screenshot({
    path: dir + "/" + name + ".png",
    animations: "disabled",
    // Keep even the synthetic teacher's selected key out of exported evidence.
    mask: name === "18-question-publish" ? [page.locator('select[name="boolean"]')] : [],
    maskColor: "#cad6c4",
  });
  console.log("PASS", name);
}
async function login(page, email = "admin73@example.test", prefix = "admin/") {
  await page.goto(base + "/en/" + prefix + "login");
  await page.waitForTimeout(850);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill("correct-horse-9");
  await page.locator("button[type=submit]").first().click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}
const findRow = (page) =>
  page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
async function find(page) {
  const search = page.getByLabel("Search", { exact: true });
  await search.fill("everyday");
  await page.waitForTimeout(500);
  const row = findRow(page);
  await row.waitFor();
  return row;
}
async function menu(row) {
  if (!(await row.locator("details").evaluate((el) => el.open)))
    await row.locator('summary[aria-label="Content actions"]').click();
}
async function selectLocation(form) {
  await form.getByLabel(/^Curriculum/).selectOption("cbse-class-6");
  await form.getByLabel(/^Chapter/).selectOption("fractions");
  await form.getByLabel(/^Topic/).selectOption("equivalent");
}
const live = async () => {
  const docs = await db.collection("publishedContent").where("titleEn", "==", title).get();
  assert.equal(docs.size, 1, "One published projection for this lesson");
  return docs.docs[0];
};
async function lessonChecks() {
  const page = await openPage();
  await login(page);
  await page.goto(base + studio);
  await click(page, "Create content");
  const form = page.locator("form").filter({ has: page.locator("#cms-title-en") });
  const blocks = form.locator('textarea[aria-label="Text"]');
  await selectLocation(form);
  await form.locator("#cms-title-en").fill(title);
  const advanced = form.locator("summary").filter({ hasText: "Advanced settings" });
  if (!(await form.locator("#cms-desc").isVisible())) await advanced.click();
  await form
    .locator("#cms-desc")
    .fill("Compare halves, quarters and eighths using a strip of paper and a measuring cup.");
  if (await form.locator("details[open]").count()) await advanced.click();
  await blocks.first().fill(introduction);
  await form
    .locator("textarea[name=ownership]")
    .fill("Original teaching material authored for this lesson.");
  await click(form, "Student preview");
  await shot(page, "01-direct-publish", text(form.locator("section"), introduction));
  loseCreateReply = true;
  await click(form, "Publish");
  await form.locator('[role="alert"]').waitFor();
  assert(lostCreateReply);
  assert.equal(await blocks.first().inputValue(), introduction);
  const versions = () => db.collection("contentRevisions").where("titleEn", "==", title).get();
  assert.equal((await versions()).size, 1);
  assert.equal((await versions()).docs[0].get("status"), "draft");
  await click(form, "Publish");
  await form.waitFor({ state: "detached" });
  assert(dialogs.some((m) => m.includes("Eligible students")));
  const first = await live();
  assert.equal((await versions()).size, 1);
  console.log("PASS lost first-draft response and retry publish the same revision exactly once");
  let row = await find(page);
  await click(row, "Edit");
  assert.equal(await blocks.first().inputValue(), introduction);
  await shot(page, "02-edit-published", form.locator("#cms-title-en"));
  await click(form, "Add block");
  await blocks.nth(1).fill(partial);
  await shot(page, "03-save-incomplete-update", blocks.nth(1));
  dismiss = true;
  await click(page.locator('[id^="revision-editor-"]'), "Cancel");
  assert.match(dialogs.at(-1), /Leave without saving/);
  assert.equal(await blocks.nth(1).inputValue(), partial);
  interrupt = true;
  await click(form, "Save Draft");
  await form.locator('[role="alert"]').waitFor();
  assert(interrupted);
  assert.equal(await blocks.nth(1).inputValue(), partial);
  console.log("PASS unsaved navigation and interrupted save retain both paragraphs");
  await click(form, "Save Draft");
  await form.waitFor({ state: "detached" });
  const changed = "Published — unpublished changes available.";
  await text(row, changed).waitFor();
  await shot(page, "04-private-draft", row);
  assert.equal((await live()).get("revisionId"), first.get("revisionId"));
  const student = await openPage({ slowStudentShell: true });
  await login(student, learner, "");
  await student.goto(base + "/en/learn/" + first.id);
  await text(student, introduction).waitFor();
  assert(!(await student.locator("body").innerText()).includes(partial));
  assert.equal(await button(student, "Edit").count(), 0);
  console.log("PASS private draft invisible to student");
  await page.reload();
  row = await find(page);
  await text(row, changed).waitFor();
  await page.locator('header button[aria-haspopup="menu"]').last().click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/content-studio"));
  await login(page);
  await page.goto(base + studio);
  row = await find(page);
  await click(row, "Continue Editing");
  assert.equal(await blocks.nth(1).inputValue(), partial);
  await shot(page, "05-continue-editing", blocks.first());
  await blocks.nth(1).fill(complete);
  await form
    .getByLabel("Change summary (optional)")
    .fill("Added a worked example and a practice exercise.");
  await form.getByLabel(/Autosave this draft/).check();
  await form.getByText("Draft saved privately").waitFor({ timeout: 32000 });
  assert.equal((await live()).get("revisionId"), first.get("revisionId"));
  console.log("PASS debounced autosave leaves the published version intact");
  await click(form, "Student preview");
  await shot(page, "06-publish-update", text(form.locator("section"), complete));
  await click(form, "Publish Update");
  await form.waitFor({ state: "detached" });
  await button(row, "Edit").waitFor();
  const second = await live();
  assert.equal(second.id, first.id);
  assert.notEqual(second.get("revisionId"), first.get("revisionId"));
  for (let i = 0; i < 4; i++) {
    await student.reload();
    await text(student, complete).waitFor();
    await student
      .locator('header button[aria-haspopup="menu"] span')
      .filter({ hasText: /^(?!S$).+/ })
      .first()
      .waitFor();
  }
  console.log("PASS student session restores with the updated lesson on four consecutive reloads");
  await menu(row);
  await click(row, "Revision History");
  await page.locator("#cms-preview-title").waitFor();
  await shot(
    page,
    "07-revision-history",
    page.getByRole("heading", { name: "Revision History", exact: true }),
  );
  await click(page, "Close preview");
  await menu(row);
  await shot(page, "08-unpublish-and-edit", button(row, "Unpublish and Edit"));
  await click(row, "Unpublish and Edit");
  await form.waitFor();
  assert(!(await second.ref.get()).exists);
  assert.equal(await blocks.nth(1).inputValue(), complete);
  assert(dialogs.some((m) => m.includes("Remove from student access")));
  await blocks.nth(1).fill(complete + " Answer: four eighths.");
  await click(form, "Republish");
  await form.waitFor({ state: "detached" });
  assert.equal((await live()).id, first.id);
  await student.reload();
  await student.getByText(/Answer: four eighths/).waitFor();
  await click(student, "Report Content");
  await student.getByLabel(/^Issue category/).selectOption("incomplete");
  await student.getByLabel(/^Details \(optional/).fill(reportText);
  await shot(student, "09-student-report", button(student, "Send report"));
  await click(student, "Send report");
  await text(student, "Report received. Thank you.").waitFor();
  await student.close();
  await page.goto(base + "/en/admin/contributors");
  const writerRow = page.locator("li").filter({ hasText: "Demo Writer" });
  await click(writerRow, "Grant publishing permission");
  await button(writerRow, "Revoke publishing permission").waitFor();
  await shot(page, "10-contributor-permission", writerRow);
  await click(writerRow, "Revoke publishing permission");
  await button(writerRow, "Grant publishing permission").waitFor();
  assert.equal(
    (await db.doc("contributorProfiles/" + writer.id).get()).get("directPublishing"),
    false,
  );
  await page.goto(base + "/en/admin/review-publish");
  await click(page, "Reported content");
  const reportRow = page.locator("li").filter({ hasText: reportText });
  await reportRow.waitFor();
  await shot(page, "11-content-moderation", reportRow);
  await click(reportRow, "Affected revision");
  await page.getByText(/Answer: four eighths/).waitFor();
  await page
    .getByLabel(/^Reason for this decision/)
    .fill("Check the illustration request with the author.");
  await click(page, "Under investigation");
  await text(page, "Decision recorded.").waitFor();
  await page.goto(base + studio);
  await find(page);
  await shot(page, "12-studio-desktop", row);
  await page.setViewportSize(mobile);
  await page.goto(base + "/hi/admin/content-studio");
  const hiSearch = page.getByLabel("खोजें", { exact: true });
  await hiSearch.fill("everyday");
  await page.waitForTimeout(500);
  await findRow(page).waitFor();
  await shot(page, "13-studio-hi-mobile", findRow(page));
  await findRow(page)
    .getByRole("button", { name: /संपादन|संपादित|बदलें/ })
    .first()
    .click();
  await form.waitFor();
  await shot(page, "14-editor-hi-mobile", form.getByLabel(/^पाठ्यक्रम/));
  await page.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS Chrome desktop, mobile, admin, student, logout, re-open, identity and moderation",
  );
}

async function authorChecks() {
  const admin = await openPage();
  await login(admin);
  await admin.goto(base + "/en/admin/contributors");
  const grant = admin.locator("li").filter({ hasText: "Demo Writer" });
  await click(grant, "Grant publishing permission");
  await button(grant, "Revoke publishing permission").waitFor();
  const page = await openPage();
  await login(page, writer.get("email"), "");
  const writerTitle = "Sharing a fruit basket equally";
  const writerText = "Four friends share twelve oranges. Each friend receives three oranges.";
  await page.goto(base + "/en/contributor/notes");
  await click(page, "Create Written lesson");
  const form = page.locator("form").filter({ has: page.locator("#cms-title-en") });
  const ownership = "I wrote these original classroom examples.";
  await selectLocation(form);
  await form.locator("#cms-title-en").fill(writerTitle);
  await form.locator('textarea[aria-label="Text"]').fill(writerText);
  await form.locator('textarea[name="ownership"]').fill(ownership);
  await click(form, "Publish");
  const row = page
    .locator("li")
    .filter({ has: page.getByRole("heading", { name: writerTitle, exact: true }) });
  await row.waitFor();
  await shot(page, "15-contributor-studio", row);
  const pub = (await db.collection("publishedContent").where("titleEn", "==", writerTitle).get())
    .docs[0];
  assert.equal(pub.get("contributorUid"), writer.id);
  await click(grant, "Revoke publishing permission");
  await button(grant, "Grant publishing permission").waitFor();
  await page.reload();
  await click(row, "Edit");
  await form.waitFor();
  assert.equal(await button(form, "Publish Update").count(), 0);
  await form
    .locator('textarea[aria-label="Text"]')
    .fill(writerText + " Try sharing twenty oranges.");
  await click(form, "Save Draft");
  await button(row, "Continue Editing").waitFor();
  assert.equal(await button(row, "Publish Update").count(), 0);
  await menu(row);
  await click(row, "Submit for review");
  await text(page, "Submitted for review.").first().waitFor();
  await text(row, "Submitted").waitFor();
  assert.equal((await pub.ref.get()).get("revisionId"), pub.get("revisionId"));
  await admin.goto(base + "/en/admin/review-publish?section=queue");
  const submitted = admin.getByRole("row").filter({ hasText: writerTitle });
  await click(submitted, "Start review");
  await button(admin, "Approve").waitFor();
  await shot(admin, "16-optional-review", button(admin, "Approve"));
  await click(admin, "Legacy pending content");
  const legacy = admin.locator("li").filter({ hasText: writerTitle });
  await button(legacy, "Publish Update").waitFor();
  await shot(admin, "17-legacy-recovery", legacy);
  await click(legacy, "Publish Update");
  await text(admin, "Published.").first().waitFor();
  const updated = await pub.ref.get();
  assert.notEqual(updated.get("revisionId"), pub.get("revisionId"));
  assert.equal(updated.get("contributorUid"), writer.id);
  await page.close();
  console.log(
    "PASS contributor publish, revoked author draft, visible optional decisions and direct legacy recovery",
  );
  await admin.goto(base + "/en/admin/question-bank");
  await click(admin, "Create Multiple Questions");
  const builder = admin
    .locator("fieldset")
    .filter({ has: admin.locator('textarea[name="ownership"]') })
    .first();
  await selectLocation(builder);
  await builder.locator('textarea[name="ownership"]').fill(ownership);
  const qName = "Measuring with quarter cups";
  const q = builder.locator("[data-row]").first();
  await q.locator('input[name="titleEn"]').fill(qName);
  await q.getByLabel(/^Question type/).selectOption("true_false");
  await q.locator('textarea[name="statementEn"]').fill("Two quarter cups equal one half cup.");
  await q.locator('select[name="boolean"]').selectOption("true");
  await q.locator("summary").filter({ hasText: "Question preview" }).click();
  await shot(admin, "18-question-publish", button(builder, "Publish"));
  await click(builder, "Publish");
  await q.getByText(/✓ Publish/).waitFor();
  await click(admin, "Cancel");
  const qr = admin
    .locator("li")
    .filter({ has: admin.getByRole("heading", { name: qName, exact: true }) });
  await click(qr, "Edit");
  assert.equal(await q.locator('select[name="boolean"]').inputValue(), "true");
  await q
    .locator('textarea[name="statementEn"]')
    .fill("Four quarter cups are equal to a half cup.");
  await q.locator('select[name="boolean"]').selectOption("false");
  await click(builder, "Publish Update");
  await qr.waitFor();
  await admin.goto(base + "/en/admin/assessments");
  await click(admin, "Create assessment");
  const quiz = admin
    .locator("form")
    .filter({ has: admin.getByLabel(/^Title .English/) })
    .first();
  await selectLocation(quiz);
  await quiz.getByLabel(/^Title .English/).fill("Measuring cups practice");
  await quiz.getByLabel(qName).check();
  await click(quiz, "Preview");
  await quiz.getByText(/Four quarter cups are equal/).waitFor();
  await shot(admin, "19-assessment-publish", button(quiz, "Publish"));
  await click(quiz, "Publish");
  await text(admin, "Assessment published.").waitFor();
  const quizRow = admin.locator("article").filter({ hasText: "Measuring cups practice" });
  const editions = await db
    .collection("assessments")
    .where("titleEn", "==", "Measuring cups practice")
    .get();
  assert.equal(editions.size, 1);
  const firstQuiz = editions.docs[0];
  const pupil = await openPage();
  await login(pupil, learner, "");
  await pupil.goto(base + "/en/assessments/" + firstQuiz.id);
  await button(pupil, "Report Content · Question").waitFor();
  await click(pupil, "Report Content · Assessment");
  const issue = "Please check the measuring cups practice instructions.";
  await pupil.getByLabel(/^Details \(optional/).fill(issue);
  const category = pupil.getByRole("combobox", { name: "Issue category" });
  await category.waitFor();
  assert(
    await category.evaluate((select) => {
      const canvas = document.createElement("canvas").getContext("2d");
      canvas.font = getComputedStyle(select).font;
      return Array.from(select.options).every(
        (option) => canvas.measureText(option.text).width + 48 <= select.clientWidth,
      );
    }),
    "All assessment issue labels fit the closed selector",
  );
  await shot(pupil, "20-assessment-report", button(pupil, "Send report"));
  await click(pupil, "Send report");
  await text(pupil, "Report received. Thank you.").waitFor();
  await pupil.close();
  await click(quizRow, "Edit");
  assert(await quiz.getByLabel(qName).isChecked());
  await quiz.getByLabel(/^Title .English/).fill("Measuring cups practice with examples");
  await click(quiz, "Save Draft");
  await button(quizRow, "Continue Editing").waitFor();
  await click(quizRow, "Publish Update");
  await button(quizRow, "Edit").waitFor();
  assert.notEqual((await firstQuiz.ref.get()).get("revisionId"), firstQuiz.get("revisionId"));
  await admin.goto(base + "/en/admin/review-publish");
  await click(admin, "Reported content");
  const reported = admin.locator("li").filter({ hasText: issue });
  await click(reported, "Affected revision");
  await admin
    .getByRole("heading", {
      name: "Affected revision · " + firstQuiz.get("revisionId"),
      exact: true,
    })
    .waitFor();
  const originalPreview = admin.getByRole("heading", {
    name: "Measuring cups practice",
    exact: true,
  });
  await originalPreview.waitFor();
  await admin
    .getByRole("heading", { name: "Measuring cups practice with examples", exact: true })
    .waitFor();
  await admin.getByText(/Four quarter cups are equal/).waitFor();
  const historyRow = (version) =>
    admin.locator("strong").filter({ hasText: version }).locator("..");
  await historyRow(/^r1 · Measuring cups practice$/).getByText("Earlier release", { exact: true }).waitFor();
  await historyRow(/^r2 · Measuring cups practice with examples$/).getByText("Published", { exact: true }).waitFor();
  await shot(admin, "21-reported-version", originalPreview);
  await admin
    .getByLabel(/^Reason for this decision/)
    .fill("The updated title distinguishes the practice activity.");
  await click(admin, "Resolve");
  await text(admin, "Decision recorded.").waitFor();
  await reported.getByText(/Resolved/).waitFor();
  console.log(
    "PASS student active assessment report, exact archived snapshot beside current publication and resolution",
  );
  await admin.close();
  assert.deepEqual(errors, []);
  console.log("PASS Chrome question edit, key hydration and assessment private edit and update");
}

try {
  if (!process.argv.includes("--author-only")) await lessonChecks();
  if (!process.argv.includes("--lesson-only")) {
    if (!process.argv.includes("--author-only"))
      await new Promise((resolve) => setTimeout(resolve, 60500 - (Date.now() % 60000)));
    await authorChecks();
  }
} catch (e) {
  for (const context of browser.contexts())
    for (const page of context.pages()) {
      console.error(page.url(), (await page.locator("body").innerText()).slice(-1700));
      await page.screenshot({
        path: ".playwright/phase83-error-" + browser.contexts().indexOf(context) + ".png",
      });
    }
  throw e;
} finally {
  await browser.close();
}
