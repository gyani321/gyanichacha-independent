import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import { getFirestore } from "firebase-admin/firestore";
import { initializeApp } from "firebase-admin/app";
import assert from "node:assert/strict";
import { getAuth } from "firebase-admin/auth";
const tokens = new WeakMap();
const label = process.env.P11_MEASURE;
assert(["before", "after","mobile"].includes(label));
assert.equal(process.env.GCLOUD_PROJECT, "demo-gyanichacha");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
initializeApp({ projectId: "demo-gyanichacha" });
const base = "http://127.0.0.1:3001",
  dir = "docs/screenshots/phase-11";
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
    if (req.headers().authorization) tokens.set(page, req.headers().authorization);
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
  if (email) await login(page, email, prefix);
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

async function verify(page, email) {
  const auth = tokens.get(page);
  assert(Boolean(auth));
  const endpoint = base + "/api/backend/accountPrivacy";
  async function send(data, status, authorization = auth, origin = base) {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", origin, authorization },
      body: JSON.stringify({ data }),
    });
    assert.equal(r.status, status);
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.match(r.headers.get("x-request-id"), /^[a-f0-9-]{36}$/);
    return (await r.json()).result;
  }
  await send({ op: "status" }, 401, "");
  await send({ op: "export" }, 403, auth, "https://example.test");
  await send({ op: "export", uid: "someone" }, 400);
  await send({ op: "request", kind: "deletion" }, 400);
  const account = await send({ op: "export" }, 200);
  assert(account.email === email && !account.uid);
  const request = { op: "request", kind: "access", confirm: true };
  await Promise.all([send(request, 200), send(request, 200)]);
  assert.deepEqual((await send({ op: "status" }, 200)).open, ["access"]);
  const { uid } = await getAuth().getUserByEmail(email);
  const db = getFirestore();
  const refs = ["users/" + uid, "studentProfiles/" + uid, "privacyRequests/" + uid + "_access"].map(
    (p) => db.doc(p),
  );
  const source = await db.getAll(...refs);
  const batch = db.batch();
  const targets = source.map((s) => {
    assert(s.exists);
    const ref = db.doc("restoreDrill/demo/" + s.ref.path);
    batch.create(ref, s.data());
    return ref;
  });
  await batch.commit();
  const restored = await db.getAll(...targets);
  restored.forEach((s, i) => assert.deepEqual(s.data(), source[i].data()));
  assert(restored[2].get("uid") === uid);
  console.log("PASS privacy, concurrent requests and synthetic Firestore restore");
}
const rows = [];
try {
 if(label==="mobile"){
 const {syncMobile}=await import("./phase12-check.mjs");
 await syncMobile(session,base,errors);
 }else{
  const writer = (
    await getFirestore()
      .collection("users")
      .where("displayName", "==", "Demo Writer")
      .limit(1)
      .get()
  ).docs[0].get("email");
  const cases = [
    ["home", "/en", null, 1360, "h1"],
    ["student", "/en/dashboard", 6, 1360, ".theme-young-explorers h2"],
    ["hindi", "/hi", null, 390, "h1"],
    ["explorers", "/hi/dashboard", 2, 390, ".theme-little-explorers h2"],
    ["champions", "/en/dashboard", 8, 820, ".theme-knowledge-champions h2"],
    ["achievers", "/en/dashboard", 11, 1360, ".theme-future-achievers h2"],
    ["writer", "/en/contributor/notes", writer, 820, "button:has-text('Create Written lesson')"],
    ["admin", "/en/admin/reporting", "admin73@example.test", 1360, "#management"],
  ];
  for (const [name, route, user, width, selector] of cases) {
    if (process.env.P11_VIEW && !process.env.P11_VIEW.split(",").includes(name)) continue;
    const email = typeof user === "number" ? "learner" + user + "@example.test" : user;
    const page = await session(email, name === "admin" ? "admin/" : "");
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
    await page.addInitScript(() => {
      window.measure11 = { lcp: null, cls: 0, event: null };
      for (const type of ["largest-contentful-paint", "layout-shift", "event"])
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (type === "largest-contentful-paint") window.measure11.lcp = Math.round(e.startTime);
            if (type === "layout-shift" && !e.hadRecentInput) window.measure11.cls += e.value;
            if (type === "event" && e.interactionId)
              window.measure11.event = Math.max(e.duration, window.measure11.event ?? 0);
          }
        }).observe({ type, buffered: true, durationThreshold: 16 });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    let api = 0;
    page.on("request", (r) => {
      if (r.url().includes(":5001/") && r.method() === "POST") api++;
    });
    console.log("CHECK", name);
    const start = Date.now();
    const response = await page.goto(base + route);
    assert.equal(response.status(), 200);
    await page.locator(selector).first().waitFor({ timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1300);
    const elapsed = Date.now() - start;
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);
    const sample = await page.evaluate(() => {
      const r = performance.getEntriesByType("resource");
      const n = performance.getEntriesByType("navigation")[0];
      return {
        ...window.measure11,
        cls: +window.measure11.cls.toFixed(4),
        dom: n.decodedBodySize,
        js: r
          .filter((e) => e.name.includes(".js") && e.initiatorType !== "fetch")
          .reduce((s, e) => s + e.decodedBodySize, 0),
        fonts: r.filter((e) => e.name.includes(".woff")).length,
        requests: r.length,
        ttfb: Math.round(n.responseStart),
        focus: document.activeElement !== document.body,
        overflow: document.documentElement.scrollWidth - innerWidth,
        lang: document.documentElement.lang,
        robots: document.querySelector("meta[name=robots]")?.content ?? "",
      };
    });
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const axe = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes
          .slice(0, 3)
          .map((n) => [n.target.join(" ").slice(0, 120), n.failureSummary?.slice(0, 155)]),
      ]),
    );
    rows.push({ name, api, elapsed, ...sample, axe });
    console.log(
      "RESULT",
      name,
      sample.lcp,
      sample.cls,
      sample.js,
      sample.dom,
      sample.overflow,
      axe.map((v) => v[0] + "=" + v[1]).join(","),
    );
    await writeFile(
      ".agent-local/phase11-" + label + (process.env.P11_VIEW ? "-extra" : "") + ".json",
      JSON.stringify(rows, null, 2),
    );
    if (label === "after") {
      assert.match(response.headers()["x-robots-tag"], /noindex/);
      assert.match(response.headers()["content-security-policy"], /object-src 'none'/);
      if (name === "home") {
        assert.equal((await fetch(base + "/api/ready")).status, 503);
        assert.equal((await fetch(base + "/api/health")).status, 200);
        assert.match(await (await fetch(base + "/robots.txt")).text(), /Disallow: \//);
        assert(!(await (await fetch(base + "/sitemap.xml")).text()).includes("<loc>"));
      }
      if (name === "student") await verify(page, email);
    }
    if (label === "after")
      await page.screenshot({ path: dir + "/" + name + ".png", animations: "disabled" });
    if (label === "after" && name === "student") {
      await page.goto(base + "/en/account");
      await page.getByRole("button", { name: "Pending requests" }).click();
      await page
        .locator("fieldset [role=status]")
        .filter({ hasText: "Full data access" })
        .first()
        .waitFor();
      await page.screenshot({ path: dir + "/privacy.png", fullPage: true });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  assert(rows.length > 0 && rows.every((r) => r.overflow <= 1 && r.focus));
  console.log("PASS Phase 11 browser", label);
}} finally {
  await browser.close();
  await getFirestore().terminate();
}
