const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = "http://127.0.0.1:5326";
const out = "node_modules/.cache/portal-check";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const context = await browser.newContext({
      baseURL: base,
      viewport: { width: 375, height: 850 },
      colorScheme: "light",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) =>
      r.request().url().startsWith(base) ? r.continue() : r.abort(),
    );
    const main = page.locator("main");
    const started = () => performance.now();
    const record = (account, flow, start, failedAttempts = 0) =>
      console.log(
        JSON.stringify({
          account,
          flow,
          elapsedMs: Math.round(performance.now() - start),
          failedAttempts,
          outcome: "passed",
        }),
      );
    const writes = async (account) =>
      (await (await fetch("http://127.0.0.1:4326/test/writes/" + account)).json()).data;
    const approve = async (account) => {
      const start = started();
      await main.getByRole("button", { name: "Approve", exact: true }).dblclick();
      await page.locator("#record-a1").getByText("Approved", { exact: true }).waitFor();
      assert.equal(await writes(account), 1);
      record(account, "approve", start);
    };
    const correct = async (account, failOnce) => {
      const start = started();
      const note = page.locator("#day-editor [name=note]");
      await note.fill("Split the call and design work");
      const submit = main.getByRole("button", { name: "Resubmit", exact: true });
      if (failOnce) {
        await submit.click();
        await main.getByText("Writes are paused. Try again later.").waitFor();
        assert.equal(await note.inputValue(), "Split the call and design work");
      }
      await submit.dblclick();
      await main.getByText("Saved", { exact: true }).waitFor();
      assert.equal(await writes(account), 1);
      record(account, "resubmit", start, failOnce ? 1 : 0);
    };
    const current = () => new URL(page.url()).pathname;
    const go = async (path) => {
      await page.goto(path, { waitUntil: "networkidle" });
      assert.ok(await main.count(), (await page.locator("body").innerText()).slice(0, 350));
    };
    const login = async (account) => {
      await context.clearCookies();
      const start = performance.now();
      const res = await context.request.post("/portal/login", {
        maxRedirects: 0,
        headers: { Origin: base },
        form: { email: account + "@example.test", password: "demo-password" },
      });
      assert.equal(res.status(), 302);
      await page.goto(res.headers().location, { waitUntil: "domcontentloaded" });
      await main.waitFor();
      console.log(
        account,
        current(),
        Math.round(performance.now() - start) + " ms to main content",
      );
      await page.waitForLoadState("networkidle");
    };
    const check = async (text) =>
      assert.ok(
        (await main.innerText()).includes(text),
        text + " absent in " + (await main.innerText()).slice(0, 400),
      );
    const snap = async (name) =>
      page.screenshot({ path: out + "/" + name + ".png", fullPage: true });
    const sizes = async (account) => {
      for (const width of [320, 375, 768, 1366]) {
        await page.setViewportSize({ width, height: width === 1366 ? 940 : 850 });
        await page.emulateMedia({ colorScheme: width === 768 ? "dark" : "light" });
        await page.waitForTimeout(140);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          account + " scroll at " + width,
        );
        const cta = main.locator("section").first().locator("a").first();
        if (await cta.count()) {
          const rect = await cta.boundingBox();
          assert.ok(
            rect.height >= 43 && rect.y + rect.height < 790,
            JSON.stringify({ account, width, rect }),
          );
        }
        if (["client", "remote", "partner", "onsite", "viewer"].includes(account))
          await snap(account + "-" + width);
        if (width === 375) await page.screenshot({ path: out + "/" + account + "-phone.png" });
      }
      await page.setViewportSize({ width: 375, height: 850 });
    };
    for (const account of [
      "legacy-client",
      "legacy-remote",
      "legacy-onsite",
      "legacy-partner",
      "client",
      "remote",
      "onsite",
      "partner",
      "viewer",
      "former",
      "submitted",
      "holiday",
      "draft",
      "setup",
      "empty",
      "long",
      "manager",
      "admin",
      "failure",
      "offline",
    ]) {
      await login(account);
      if (account.startsWith("legacy-")) {
        assert.equal(
          current(),
          account === "legacy-client"
            ? "/portal"
            : account === "legacy-onsite"
              ? "/portal/payslips"
              : "/portal/timesheet",
        );
        await snap(account);
        const start = started();
        if (account === "legacy-client") {
          await check("Your projects");
          await main.getByText("Review the checkout designs", { exact: true }).click();
          await page.locator("#record-a1").waitFor();
          record(account, "open decision", start);
          await approve(account);
        }
        if (account === "legacy-onsite") {
          await main.locator('a[href="/portal/payslips/2026-11"]').click();
          await main.getByText("Print payslip").waitFor();
          record(account, "open payslip", start);
        }
        if (account === "legacy-remote") {
          await main.getByText("Correct returned hours", { exact: true }).click();
          await page.locator('#day-editor [name=date][value="2026-12-15"]').waitFor();
          record(account, "open correction", start);
          await correct(account, false);
          await go("/portal/home");
          assert.equal(current(), "/portal/timesheet");
        }
        continue;
      }
      if (["manager", "admin"].includes(account)) {
        await check("Assigned projects");
        await go("/portal/home");
        assert.equal(current(), "/portal");
        continue;
      }
      if (["client", "remote", "partner", "onsite", "viewer", "long"].includes(account))
        await sizes(account);
      if (account === "client") {
        await check("USD");
        await check("3,250");
        await check("Review the checkout designs");
        const review = main.getByRole("link", { name: "Review", exact: true });
        const start = started();
        await review.focus();
        await page.keyboard.press("Enter");
        await page.locator("#record-a1").waitFor();
        assert.equal(new URL(page.url()).hash, "#record-a1");
        record(account, "open decision", start);
        await page.getByRole("button", { name: "More project sections" }).click();
        await page.getByRole("menuitem", { name: "Discussion" }).waitFor();
        await page.keyboard.press("Escape");
        await approve(account);
        await page.goBack();
        await main.getByLabel("Filter by project").waitFor();
        assert.ok(!(await main.innerText()).includes("Review the checkout designs"));
        await main.getByLabel("Filter by project").selectOption("b".repeat(24));
        await main.getByText("Share brand assets and content").first().waitFor();
        assert.ok(page.url().includes("?project="));
        assert.ok(!(await main.innerText()).includes("3,250"));
        await page.reload();
        await check("Open setup checklist");
        await snap("onboarding");
        await go("/portal?project=foreign");
        assert.equal(new URL(page.url()).search, "");
        await go("/portal?status=active");
        assert.equal(current(), "/portal/projects");
        await check("Your projects");
      } else if (account === "viewer") {
        assert.ok(
          !/Review the checkout designs|Review & sign|Open checklist/.test(await main.innerText()),
        );
        await check("Project progress");
        await go("/portal/projects/" + "a".repeat(24) + "/decisions/approvals");
        assert.equal(await main.getByRole("button", { name: "Approve", exact: true }).count(), 0);
        await go("/portal/home");
        assert.equal(current(), "/portal");
      } else if (account === "failure") {
        await check("Couldn’t load Billing");
        await check("Balance unavailable");
        await main.getByRole("button", { name: "Retry" }).click();
        await main.getByText(/3,250/).waitFor();
      } else if (account === "empty") {
        await check("Contact WebLaud");
      } else if (account !== "long") {
        assert.equal(current(), "/portal/home");
        assert.ok(!(await page.content()).includes("987654"));
        assert.equal((await main.innerText()).includes("Company"), account === "partner");
        if (account === "remote") {
          await check("Please split");
          const start = started();
          await main.getByRole("link", { name: "Correct hours" }).click();
          const date = page.locator("#day-editor [name=date]");
          await date.waitFor();
          assert.equal(await date.inputValue(), "2026-12-15");
          await check("Please split");
          record(account, "open correction", start);
          await page.waitForTimeout(300);
          assert.ok((await date.boundingBox()).y < 800);
          await correct(account, true);
          await go("/portal/projects");
          await check("Today’s hours submitted");
          assert.equal(current(), "/portal/home");
          await go("/portal/finance");
          assert.equal(current(), "/portal/home");
        }
        if (account === "partner") {
          await check("3 actions to review");
          await fetch("http://127.0.0.1:4326/test/revoke-partner", { method: "POST" });
          await go("/portal/finance");
          assert.equal(current(), "/portal/home");
          assert.ok(!(await main.innerText()).includes("Company"));
          assert.equal(await page.locator('a[href="/portal/payroll"]').count(), 0);
        }
        if (account === "offline") {
          await check("Home summary");
          await check("Payslips unavailable");
          assert.ok(!(await main.innerText()).includes("caught up"));
          await main.getByRole("button", { name: "Retry" }).click();
          await main.getByText("Today’s hours submitted").waitFor();
        }
        if (account === "onsite") {
          assert.ok(!/timesheet|log hours/i.test(await main.innerText()));
          const start = started();
          await main.getByRole("link", { name: "Open payslip" }).click();
          await main.getByText("Print payslip").waitFor();
          assert.equal(current(), "/portal/payslips/2026-11");
          record(account, "open payslip", start);
        }
        if (account === "former") await check("Past remote timesheets");
        if (account === "submitted") await check("Today’s hours submitted");
        if (account === "holiday") await check("No hours due today");
        if (account === "draft") await check("Resume draft");
        if (account === "setup") await check("Contact administrator");
      }
    }
    const preview = async (path, title, name) => {
      await go(path);
      await check(title);
      for (const width of [320, 375, 768, 1366]) {
        await page.setViewportSize({ width, height: 950 });
        await page.waitForTimeout(130);
        const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(size[0] <= size[1] + 1, name + " overflow " + size);
        await page.screenshot({ path: out + "/" + name + "-" + width + ".png" });
      }
      console.log("Verified", name);
    };
    const project = "/portal/projects/" + "a".repeat(24);
    await login("client");
    await preview(project + "/messages", "Awaiting project manager", "messages");
    assert.ok(!(await main.innerText()).includes("Internal planning"));
    await main.getByLabel("Message type").selectOption("Mentions");
    await check("Can you check the font?");
    await preview(project + "/delivery", "Acknowledge receipt", "handover");
    await main.getByText("Report an issue").click();
    await main.getByLabel("Subject", { exact: true }).fill("Mobile issue");
    await main.getByLabel("What happened?").fill("The payment button shifted.");
    await main.getByRole("button", { name: "Submit issue" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    await preview(
      "/portal/invoices/" + "a".repeat(24) + "/history",
      "Download receipt",
      "payments",
    );
    await login("viewer");
    await go(project + "/delivery");
    await check("Mobile receipt layout");
    assert.equal(await main.getByText("Report an issue", { exact: true }).count(), 0);
    assert.equal(
      await main.getByRole("button", { name: /Acknowledge receipt|^Reply$/ }).count(),
      0,
    );
    await login("remote");
    await preview("/portal/calendar", "Winter holiday", "calendar");
    await preview("/portal/leave", "Coverage confirmed.", "leave");
    await main.getByLabel("First day").fill("2026-12-23");
    await main.getByLabel("Last day").fill("2026-12-24");
    await main.getByLabel("Designated administrator").selectOption("d".repeat(24));
    await main.getByLabel("Private reason").fill("Family event");
    await main.getByRole("button", { name: "Send request" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    await preview("/portal/employment-documents", "Employment confirmation", "employee-documents");
    await preview("/portal/reviews", "Improve handover quality", "reviews");
    await main.getByLabel("Progress and outcome").fill("Finished the checklist.");
    await main.getByRole("button", { name: "Submit for review" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    await preview("/portal/timesheet?month=2026-12", "Work report", "monthly-report");
    await main.getByText("Work report ·", { exact: false }).first().click();
    await check("No submitted entries this month.");
    await login("admin");
    await preview("/portal/leave", "Record decision", "review-leave");
    await main.locator("select[name=state]").selectOption("approved");
    await main.getByLabel("Reason shared with employee").fill("Team coverage arranged.");
    await main.getByRole("button", { name: "Record decision" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    await preview("/portal/reviews", "Private feedback", "review-goal");
    await main.locator("select[name=state]").selectOption("changes");
    await main.getByLabel("Private feedback").fill("Add the support contact.");
    await main.getByRole("button", { name: "Send decision" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    await preview(project + "/delivery", "Send update", "support-triage");
    await main.locator("select[name=status]").selectOption("resolved");
    await main.getByLabel("Message visible to the client and team").fill("Fixed on mobile.");
    await main.getByRole("button", { name: "Send update" }).click();
    await main.getByText("Saved", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log("Portal flows passed");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
