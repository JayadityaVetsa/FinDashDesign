// Run against a local Next.js development server with account access disabled.
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkGuestMode() {
  const origin = "http://127.0.0.1:3471";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "-H",
      "127.0.0.1",
      "-p",
      "3471",
    ],
    {
      env: {
        ...process.env,
        NEXT_PUBLIC_GUEST_ONLY: "true",
        NEXT_TELEMETRY_DISABLED: "1",
        DATABASE_URL: "",
        POSTGRES_URL: "",
        ANALYSIS_URL: "",
        FINDASH_KEY_SECRET: "",
        APP_ORIGIN: origin,
      },
      stdio: "inherit",
      windowsHide: true,
    },
  );
  let browser;
  try {
    let ready = false;
    for (let n = 0; n < 120; n++) {
      if (server.exitCode !== null) throw Error("Guest server stopped");
      try {
        if ((await fetch(origin)).ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((done) => setTimeout(done, 400));
    }
    assert.ok(ready);
    const session = await fetch(origin + "/api/auth");
    assert.equal(session.status, 200);
    assert.equal(await session.json(), null);
    const registration = await fetch(origin + "/api/auth", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        register: true,
        email: "preview@example.test",
        password: "Preview only test",
      }),
    });
    assert.equal(registration.status, 403);
    const workspace = await fetch(origin + "/api/workspace?resource=research", {
      headers: { Cookie: "findash-session=" + "0".repeat(64) },
    });
    assert.equal(workspace.status, 401);
    browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 1366, height: 910 },
    });
    page.setDefaultTimeout(60000);
    await page.goto(origin + "/login");
    await page.getByText("Device only", { exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: /Sign in|Create account|My dashboards/ })
        .count(),
      0,
    );
    const note = page.getByLabel("Research notes", { exact: true });
    await note.fill("Private browser draft");
    await page.reload();
    await page.waitForSelector("fieldset:not([disabled])");
    assert.equal(await note.inputValue(), "Private browser draft");
    await page.getByRole("button", { name: "Start guided research" }).click();
    await page.getByRole("button", { name: "Cite sales in notes" }).click();
    assert.match(
      await note.inputValue(),
      /Private browser draft[\s\S]*478,834M.*sec.gov/,
    );
    await page.getByLabel("Export page", { exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Markdown report", { exact: true }).click(),
    ]);
    assert.match(
      require("node:fs").readFileSync(await download.path(), "utf8"),
      /Private browser draft/,
    );
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => {
      window.print = () => {
        const report = document.getElementById("research-print");
        document.body.dataset.printCheck = JSON.stringify({
          text: report?.innerText,
          visible: !!report?.offsetHeight,
          notebookHidden: !document.querySelector(".research")?.offsetHeight,
        });
      };
    });
    await page.getByLabel("Export page", { exact: true }).click();
    await page.getByText("Print report / Save as PDF").click();
    const printed = await page.evaluate(() => JSON.parse(document.body.dataset.printCheck));
    assert.match(printed.text, /Private browser draft/);
    assert.ok(printed.visible && printed.notebookHidden);
    await page.emulateMedia({ media: "screen" });
    await page.goto(origin + "/demo");
    await page.waitForSelector("fieldset:not([disabled])");
    assert.match(await note.inputValue(), /Example thesis/);
    await page.getByLabel("Excess cash", { exact: false }).fill("100");
    await page.getByLabel("Debt ($M)").fill("25");
    await page.getByLabel("Diluted shares (M)").fill("10");
    await page.getByText(/Implied value per share/).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page
      .getByRole("button", { name: "Edit assumptions", exact: true })
      .click();
    const sheet = page.getByRole("dialog", { name: "Edit assumptions" });
    await sheet.getByRole("slider").first().press("ArrowRight");
    await sheet.getByText("5.1%").waitFor();
    await page.screenshot({ path: "data/research-demo-mobile.png" });
    await sheet.getByRole("button", { name: "Done" }).click();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await page.goto(origin);
    await page.waitForSelector("fieldset:not([disabled])");
    assert.match(await note.inputValue(), /Private browser draft/);
    await page.setViewportSize({ width: 1366, height: 910 });
    await page.getByTitle("Switch to dark mode").click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    await page.screenshot({ path: "data/dark-preview.png" });
    console.log(
      "Guest preview passed. Signup blocked, private routes denied and browser editing preserved.",
    );
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}
checkGuestMode().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
