import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = "http://127.0.0.1:3001";
const dir = "docs/screenshots/phase-08-2";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--disable-background-networking"],
});
try {
  for (const role of ["student", "admin"]) {
    const page = await browser.newPage({ bypassCSP: true, viewport: { width: 1360, height: 950 } });
    page.setDefaultTimeout(18000);
    await page.route("**/*", async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (!["127.0.0.1", "localhost"].includes(u.hostname)) return route.abort();
      if (u.port !== "5001") return route.continue();
      const headers = {
        "access-control-allow-origin": base,
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, OPTIONS",
        "content-type": "application/json",
      };
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const response = await fetch(base + "/api/backend/" + u.pathname.split("/").pop(), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: req.headers().authorization ?? "",
        },
        body: req.postData(),
      });
      if (!response.ok) console.log(u.pathname, response.status);
      return route.fulfill({ status: response.status, headers, body: await response.text() });
    });
    page.on("pageerror", (e) => console.log(e.message.slice(0, 160)));
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        name + " overflow",
      );
      await page.screenshot({ path: dir + "/" + name + ".png", fullPage: true });
      console.log("PASS", name);
    };
    try {
      if (role === "student") {
        await page.goto(base + "/en/premium");
        await page.getByText("Planned for Premium").waitFor();
        await shot("premium");
      }
      await page.goto(base + "/en/" + (role === "admin" ? "admin/" : "") + "login");
      await page.waitForTimeout(900);
      await page
        .locator("input[type=email]")
        .fill(role === "admin" ? "admin73@example.test" : "learner6@example.test");
      await page.locator("input[type=password]").fill("correct-horse-9");
      await page.locator("button[type=submit]").first().click();
      await page.waitForURL((url) => !url.pathname.endsWith("/login"));
      for (const locale of ["en", "hi"]) {
        const hi = locale === "hi";
        if (hi) await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(base + "/" + locale + (role === "admin" ? "/admin" : "") + "/membership");
        if (role === "admin") {
          await page.getByRole("button", { name: hi ? "बिलिंग" : "Billing", exact: true }).click();
          await page
            .getByText(hi ? "स्थानीय परीक्षण · भुगतान बंद" : "Isolated mock · No gateway or charges")
            .waitFor();
          await page.getByText(hi ? "नया कूपन" : "New coupon", { exact: true }).click();
          await page.locator('input[name="code"]:visible').first().waitFor();
          await shot("admin-" + locale);
        } else {
          await page
            .locator("summary")
            .filter({ hasText: hi ? "बिलिंग और ऑर्डर इतिहास" : "Billing & order history" })
            .click();
          await page.locator('select[name="interval"]').selectOption("monthly");
          await page.locator('input[name="coupon"]').fill("RACE82");
          await page.getByRole("button", { name: hi ? "मूल्य जाँचें" : "Review price" }).click();
          const confirm = page.getByRole("button", {
            name: hi ? "परीक्षण ऑर्डर की पुष्टि करें" : "Confirm simulated order",
          });
          await confirm.waitFor();
          await shot("checkout-" + locale);
          await confirm.click();
          await page
            .getByRole("button", { name: hi ? "स्थिति जाँचें" : "Check status", exact: true })
            .waitFor();
          await page
            .getByRole("button", { name: hi ? "ऑर्डर रद्द करें" : "Cancel order", exact: true })
            .click();
          await page.locator('select[name="interval"]').waitFor();
          console.log("PASS checkout confirmation and cancellation", locale);
        }
      }
    } catch (e) {
      console.log(page.url(), (await page.locator("body").innerText()).slice(0, 650));
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
