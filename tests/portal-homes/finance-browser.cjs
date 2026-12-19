// After a dashboard build, run: node tests/portal-homes/run.cjs --finance
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:5326";
const out = "node_modules/.cache/portal-check";

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ baseURL: base, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      route
        .request()
        .url()
        .startsWith(base + "/")
        ? route.continue()
        : route.abort(),
    );
    const main = page.locator("main");
    const login = async (account, area) => {
      await context.clearCookies();
      const response = await context.request.post("/" + area + "/login", {
        maxRedirects: 0,
        headers: { Origin: base },
        form: { email: account + "@example.test", password: "local-fixture" },
      });
      assert.equal(response.status(), 302, account + " login");
    };
    const go = async (path) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await main.waitFor();
    };
    const check = async (value) => {
      const text = await main.innerText();
      assert.ok(
        text.includes(value),
        JSON.stringify({ value, url: page.url(), text: text.slice(0, 400) }),
      );
    };
    const sizes = async (name) => {
      for (const width of [320, 375, 768, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: width === 1366 ? "dark" : "light" });
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert.ok(overflow <= 1, name + " overflow at " + width + " by " + overflow + "px");
        if (width === 375 || width === 1366)
          await page.screenshot({ path: out + "/" + name + "-" + width + ".png", fullPage: true });
      }
      console.log(name, "passed at 320, 375, 768 and 1366px");
    };
    const admin = "/cpadmin/finance",
      portal = "/portal/finance";
    await login("owner", "cpadmin");
    await go(admin);
    await check("Available balance");
    await check("October 2026 financial report");
    await main.getByRole("button", { name: "Client payment", exact: true }).waitFor();
    await sizes("finance-overview");
    await main.getByRole("link", { name: "Monthly reports" }).click();
    await main.getByRole("heading", { name: "Monthly financial reports" }).waitFor();
    await sizes("finance-archive");
    await main.getByRole("link", { name: "Review September 2026 draft" }).click();
    await main.getByText("Review required before publication").waitFor();
    assert.ok(await main.getByRole("button", { name: "Publish report" }).isDisabled());
    await go(admin + "/reports/2026-11?draft=1");
    await main.getByText("Transaction appendix", { exact: false }).click();
    await check("Hosting and software");
    await sizes("finance-draft");
    const saveNotes = async (notes) => {
      await main.getByLabel("Report notes").fill(notes);
      assert.ok(await main.getByRole("button", { name: "Publish report" }).isDisabled());
      await main.getByRole("button", { name: "Save and refresh" }).click();
      await main.getByText("Draft saved and refreshed.").waitFor();
    };
    const publish = async (version) => {
      await main.getByRole("button", { name: "Publish report" }).click();
      await main.getByRole("button", { name: "Confirm publication" }).click();
      await page.waitForURL("**/reports/2026-11?version=" + version);
      await main.getByRole("link", { name: "Download PDF" }).waitFor();
    };
    await saveNotes("Reviewed November figures");
    await publish(1);
    await main.getByRole("button", { name: "Create revision" }).click();
    await main.getByLabel("Report notes").waitFor();
    await saveNotes("Revised November figures");
    await publish(2);
    await login("partner", "portal");
    await go("/portal/home");
    await main.getByRole("link", { name: "November 2026 financial report" }).click();
    await main.getByText("Revised November figures").waitFor();
    assert.equal(await main.getByRole("button", { name: /Publish|revision/ }).count(), 0);
    await sizes("finance-published");
    await main.getByRole("link", { name: "Version 1", exact: true }).click();
    await main.getByText("Reviewed November figures").waitFor();
    const download = main.getByRole("link", { name: "Download PDF" });
    assert.equal(await download.getAttribute("href"), portal + "/reports/2026-11/pdf?version=1");
    const [file] = await Promise.all([page.waitForEvent("download"), download.click()]);
    assert.equal(await file.failure(), null);
    await go(portal);
    await check("View only");
    assert.equal(await main.getByRole("button", { name: "Client payment" }).count(), 0);
    await go(portal + "/reports");
    assert.ok(!(await main.innerText()).includes("September 2026"));
    await go(portal + "/reports/2026-09?draft=1");
    assert.ok(!(await main.innerText()).includes("Confirm who paid"));
    const denied = await context.request.get(portal + "/reports/2026-09/pdf?draft=1");
    assert.equal(denied.status(), 403);
    await login("remote", "portal");
    await go(portal + "/reports/2026-11");
    assert.equal(new URL(page.url()).pathname, "/portal/home");
    assert.ok(!(await main.innerText()).includes("financial report"));
    assert.deepEqual(errors, []);
    console.log("Save, publish, revise, previous PDF, read-only and non-partner checks passed");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
