const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { startPostgresGateway } = require("./postgres-gateway.cjs");
const { mkdirSync } = require("node:fs");
async function main() {
  const db = await startPostgresGateway();
  const url = "http://127.0.0.1:3456";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3456",
    ],
    {
      env: {
        ...process.env,
        DATABASE_URL: db.url,
        APP_ORIGIN: url,
        ALLOW_REGISTRATION: "true",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      windowsHide: true,
      stdio: "inherit",
    },
  );
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw Error("Local server exited");
      try {
        if ((await fetch(url)).ok) break;
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    browser = await chromium.launch({ headless: true });
    const p = await browser.newPage({ viewport: { width: 1430, height: 976 } });
    p.setDefaultTimeout(35000);
    p.on("pageerror", (err) => console.error(err.message));
    const button = (name) => p.getByRole("button", { name, exact: true });
    const note = p.getByLabel("Research notes", { exact: true });
    const ready = () => p.waitForSelector("fieldset:not([disabled])");
    await p.goto(url);
    await ready();
    mkdirSync("data", { recursive: true });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "data/desktop.png" });
    const stocks = await browser.newPage({
      viewport: { width: 1340, height: 935 },
    });
    stocks.setDefaultTimeout(15000);
    await stocks.goto(url);
    for (const [ticker, cik] of [
      ["anet", "1596532"],
      ["ORCL", "1341439"],
    ]) {
      const response = await fetch(url + "/api/filing?ticker=" + ticker);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).cik, cik);
    }
    assert.equal(
      (await fetch(url + "/api/filing?ticker=XYZZUNVERIFIED")).status,
      404,
    );
    const stockButton = (name) =>
      stocks.getByRole("button", { name, exact: true });
    await stockButton("Find a company").click();
    const lookup = stocks.getByLabel("Search by company or symbol");
    await lookup.fill("$anet");
    await stockButton("Track ANET").click();
    await lookup.press("Enter");
    await stocks.getByRole("heading", { name: "Arista Networks" }).waitFor();
    await stocks.screenshot({ path: "data/arista.png" });
    await stockButton("Peer comparison").click();
    await stocks.getByLabel("Search compare with").fill("Oracle");
    await stockButton("ORCL · Oracle").click();
    await stocks
      .locator("#block-Compare")
      .getByRole("link", { name: /ORCL ·/ })
      .waitFor();
    await stockButton("DCF valuation").click();
    const discount = stocks.getByRole("slider", {
      name: "Discount rate (WACC)",
    });
    await discount.press("ArrowRight");
    await stocks.reload();
    await stocks.getByRole("heading", { name: "Arista Networks" }).waitFor();
    assert.equal(await discount.inputValue(), "10.5");
    await stocks
      .locator("#block-Compare")
      .getByRole("link", { name: /ORCL ·/ })
      .waitFor();
    await stocks
      .locator("#block-Valuation")
      .screenshot({
        path: "data/dcf.png",
        style: ".research > header { visibility: hidden }",
      });
    await stockButton("Find a company").click();
    await lookup.fill("ORCL");
    await stockButton("Track ORCL").click();
    await lookup.fill("JPM");
    await stockButton("Track JPM").click();
    await stockButton("Watchlist · 3").click();
    await stockButton("Reorder ANET").press("ArrowUp");
    assert.equal(
      await stocks.locator('[data-sort="stocks"] strong').nth(1).innerText(),
      "ANET",
    );
    await stocks.getByText("Add a price", { exact: true }).first().click();
    await stocks.getByLabel("Price in USD").first().fill("155.20");
    await stockButton("Save price").click();
    await stockButton("Close search").click();
    await stocks.reload();
    await stocks.getByRole("button", { name: /Stock watchlist/ }).click();
    await stocks.getByText(/155.2 .*Manual/).waitFor();
    await stockButton("Explore").click();
    await stocks
      .locator(".stock-finder")
      .screenshot({ path: "data/stocks.png" });
    await lookup.fill("orcl");
    await lookup.press("Enter");
    await stocks.getByRole("heading", { name: "Oracle" }).waitFor();
    await stocks.setViewportSize({ width: 375, height: 810 });
    await stockButton("Find a company").click();
    await stockButton("Untrack ORCL").waitFor();
    assert.ok(
      await stocks
        .locator(".stock-finder")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    await stocks.screenshot({ path: "data/stocks-mobile.png" });
    await stocks.close();
    console.log(
      "ANET and ORCL, watchlist persistence, manual price, comparison and DCF passed",
    );
    await button("Quick start").click();
    await p.getByRole("button", { name: /Start with the filing/ }).click();
    assert.ok(await p.locator(".source details").evaluate((d) => d.open));
    await button("Compare cases").click();
    await button("Hide other case").click();
    await button("New page").click();
    await p.getByRole("button", { name: /Investment memo/ }).click();
    await p.getByPlaceholder(/Investment memo/).fill("Supplier risk");
    await button("Create page").click();
    await p.getByRole("heading", { name: "Supplier risk" }).waitFor();
    await p.getByLabel("New task").fill("Check geography");
    await button("Add task").click();
    await p.getByLabel("Check geography").check();
    await button("Change cover").click();
    await button("Blue coast").click();
    await p.reload();
    await ready();
    assert.ok(await p.getByLabel("Check geography").isChecked());
    assert.ok(await p.locator(".heading.coast").count());
    await note.fill("");
    await note.press("/");
    await p.getByRole("dialog", { name: "Add a block" }).waitFor();
    await button("Close blocks").click();
    await button("Reorder task 4").press("ArrowUp");
    await button("Reorder Research checklist").dragTo(p.locator("#block-Notes"));
    assert.equal(
      await p.locator(".gridbook [id^=block-]").nth(1).getAttribute("id"),
      "block-Checklist",
    );
    await button("Add block").click();
    await p.getByRole("button", { name: /Text section/ }).click();
    await p.getByLabel("Section title").fill("Catalysts");
    await p.getByLabel("Section text").fill("New customer wins");
    await button("Reorder Catalysts").press("ArrowUp");
    await p.locator("#block-Chart .grip").dragTo(p.locator("#block-Checklist .blockhead"));
    await p.locator('[data-sort="pages"] .grip').first().press("ArrowDown");
    await p.reload();
    await ready();
    assert.equal(
      await p.getByLabel("Section text").inputValue(),
      "New customer wins",
    );
    assert.equal(
      await p.locator(".gridbook [id^=block-]").first().getAttribute("id"),
      "block-Checklist",
    );
    assert.ok(
      (await p.locator('[data-sort="pages"]').nth(1).innerText()).includes(
        "Supplier risk",
      ),
    );
    await p.getByText("Page settings", { exact: true }).click();
    await button("Archive page").click();
    await p.getByText("Archived (1)").click();
    await button("Restore Supplier risk").click();
    await button("Find a company").click();
    await p.getByLabel("Search by company or symbol").fill("Supplier risk");
    await p.keyboard.press("Enter");
    assert.ok(await p.getByLabel("Check geography").isChecked());
    console.log(
      "Guide, comparison, new memo, cover and checklist persistence passed",
    );
    await button("Find a company").click();
    await p.getByLabel("Search by company or symbol").fill("MSFT");
    await p.keyboard.press("Enter");
    await p.getByRole("heading", { name: "Microsoft" }).waitFor();
    assert.equal(await p.locator("dialog[open]").count(), 0);
    await note.click();
    await note.fill("Test the next filing");
    assert.equal(await note.inputValue(), "Test the next filing");
    const slider = p.getByRole("slider").first();
    await slider.press("ArrowRight");
    assert.equal(await slider.inputValue(), "5.1");
    await p.reload();
    await ready();
    await p.getByRole("heading", { name: "Microsoft" }).waitFor();
    assert.equal(await note.inputValue(), "Test the next filing");
    assert.equal(await slider.inputValue(), "5.1");
    console.log("Saved and restored the note and model");
    // Simulate an earlier saved snapshot. A check may offer an updated copy
    // but must never replace the model under a user's notes.
    await p.evaluate(() => {
      const key = "findash-research-guest-v1";
      const data = JSON.parse(localStorage.getItem(key));
      const item = data.pages.find((x) => x.id === data.selected);
      Object.assign(item.report, {
        accession: "previous",
        year: 2023,
        end: "2023-06-30",
      });
      localStorage.setItem(key, JSON.stringify(data));
    });
    await p.reload();
    await ready();
    await p.getByText(/New filing · FY 2026 sales/).waitFor();
    await p.getByText(/case from FY 2023 projects/).waitFor();
    await p.getByText("What changed?", { exact: true }).click();
    await button("Check snapshot").click();
    const copy = p.getByRole("button", { name: /Open FY 2026 in a copy/ });
    await copy.waitFor();
    await p
      .getByText(/FY 2023 snapshot/)
      .first()
      .waitFor();
    await copy.click();
    await p
      .getByText(/FY 2026 snapshot/)
      .first()
      .waitFor();
    assert.equal(await note.inputValue(), "Test the next filing");
    const snapshots = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("findash-research-guest-v1")).pages.map(
        (x) => x.report.accession,
      ),
    );
    assert.ok(snapshots.includes("previous"));
    console.log("Updated copy kept both snapshots and the original notes");
    await button("Python cell").click();
    await button("Run Python").click();
    const result = p.locator("#block-Python pre");
    await result.waitFor().catch(async (error) => {
      console.error(await p.locator("#block-Python").innerText());
      throw error;
    });
    console.log(await result.innerText());
    const year5 = (331839 * 1.051 ** 5).toLocaleString("en-US", {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    });
    assert.ok((await result.innerText()).includes(year5));
    const code = p.getByLabel("Python code");
    await code.fill(
      "import js\nprint(js.location.origin)\nawait js.fetch('https://example.invalid')",
    );
    await button("Run Python").click();
    await button("Run Python").waitFor();
    console.log("Checking blocked network access");
    assert.match(await result.innerText(), /Network disabled/);
    await code.fill("while True: pass");
    await button("Run Python").click();
    await button("Stop").click();
    await p.getByText(/Stopped or unavailable/).waitFor();
    await button("Peer comparison").click();
    await button("Financial statements").click();
    await button("Remove Compare").click();
    await button("Undo removal").click();
    await p.getByText("Compare with", { exact: false }).first().waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(600);
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(400);
    await p.screenshot({ path: "data/mobile.png" });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await p.setViewportSize({ width: 1300, height: 930 });
    await p.goto(url + "/login?mode=signup");
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "data/signup.png" });
    await p.locator("input[type=email]").fill("local@example.test");
    await p.locator("input[type=password]").fill("Hello demo password!");
    await p
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await p.getByText("Track a portfolio").first().waitFor();
    await p.screenshot({ path: "data/onboarding.png" });
    await p.getByText("Track a portfolio").first().click();
    await p.waitForURL("**/dashboard");
    await p.getByText("Manual prices & portfolio analysis").waitFor();
    await button("Search stocks").click();
    await p.getByPlaceholder(/Search stocks by name/).fill("ANET");
    await p.getByRole("button",{name:/ANET.*Arista Networks/}).first().click();
    const snapshot=p.getByRole("link",{name:/ANET.*Arista Networks/});
    await snapshot.waitFor();
    assert.ok((await snapshot.innerText()).includes("FY 2025"));
    await p.getByText("All changes saved").waitFor();
    await p.reload();
    await snapshot.waitFor();
    console.log("Dashboard stock search, filing fallback and widget persistence passed");
    await p.goto(url);
    await button("Account sync").click();
    await button("Save this page as a new copy").click();
    await p.getByText("Saved", { exact: true }).waitFor();
    await button("Pin to dashboard").click();
    await button("Save").click();
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.goto(url + "/dashboard");
    await p
      .getByText(/Year 5 modeled sales/)
      .first()
      .waitFor();
    await p.screenshot({ path: "data/dashboard.png" });
    await p.getByLabel("Ticker", { exact: true }).first().fill("AAPL");
    await p.getByLabel("Shares", { exact: true }).first().fill("2");
    await p.getByLabel("Cost per share ($)").fill("120");
    await p.getByLabel(/Price today/).fill("130");
    await button("Add holding").click();
    await p.getByText("$260.00", { exact: true }).first().waitFor();
    await p.getByText("All changes saved").waitFor();
    await p.getByRole("link", { name: "Research", exact: true }).click();
    await p.getByText("Saved", { exact: true }).waitFor();
    await p
      .getByRole("heading", { name: /Microsoft/ })
      .first()
      .waitFor();
    console.log("Mobile, onboarding, account copy and pin passed");
    const q = await browser.newPage({ viewport: { width: 375, height: 810 } });
    await q.goto(url + "/login?mode=signup");
    await q.getByLabel("Email address").fill("model@example.test");
    await q.locator("#password").fill("Another test password!");
    await q.getByRole("button", { name: "Create account" }).click();
    await q.getByRole("button", { name: /Build a forecast/ }).click();
    await q.getByRole("combobox").selectOption("MSFT");
    await q.screenshot({ path: "data/mobile-start.png" });
    await q.getByRole("button", { name: /Create Microsoft page/ }).click();
    await q
      .getByRole("heading", { name: /Microsoft .* Forecast lab/ })
      .waitFor();
    await q.getByRole("button", { name: "Run Python", exact: true }).waitFor();
    assert.equal(
      await q.evaluate(() => document.documentElement.scrollWidth),
      375,
    );
    await q.getByRole("button", { name: "Track stock", exact: true }).click();
    await q.getByLabel("Research notes", { exact: true }).fill("Autosaved forecast");
    await q.getByText("Saved", { exact: true }).waitFor();
    await q.reload();
    await q
      .getByRole("heading", { name: /Microsoft .* Forecast lab/ })
      .waitFor();
    assert.equal(
      await q.getByLabel("Research notes", { exact: true }).inputValue(),
      "Autosaved forecast",
    );
    await q
      .getByRole("button", { name: "On watchlist", exact: true })
      .waitFor();
    console.log(
      "Mobile signup, persisted forecast lab, watchlist and autosave passed",
    );
  } finally {
    if (browser) await browser.close();
    server.kill();
    await db.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
