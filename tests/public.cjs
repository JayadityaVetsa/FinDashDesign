// Read-only deployment smoke. All edits use a disposable guest browser profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function check() {
  const url = process.argv[2] || "https://fin-dash-design-ad43.vercel.app";
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1400, height: 950 } });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (
        r.url().startsWith(url) &&
        r.status() >= 400 &&
        !r.url().includes("_vercel/")
      )
        errors.push(new URL(r.url()).pathname + " " + r.status());
    });
    const button = (name) => p.getByRole("button", { name, exact: true });
    await p.goto(url + "/?company=ANET");
    await p.getByRole("heading", { name: "Arista Networks" }).waitFor();
    await button("Track stock").click();
    await button("Find a company").click();
    const input = p.getByLabel("Search by company or symbol");
    await input.fill("ORCL");
    await input.press("Enter");
    await p.getByRole("heading", { name: "Oracle" }).waitFor();
    await button("DCF valuation").click();
    await p.getByLabel("Research notes", { exact: true }).fill("A browser-only test");
    await p
      .locator("#block-Notes .grip")
      .dragTo(p.locator("#block-Model .blockhead"));
    await p.reload();
    await p.getByRole("heading", { name: "Oracle" }).waitFor();
    assert.equal(
      await p.getByLabel("Research notes", { exact: true }).inputValue(),
      "A browser-only test",
    );
    assert.equal(
      await p.locator("[data-sort=blocks]").nth(1).getAttribute("id"),
      "block-Notes",
    );
    await button("Python cell").click();
    await button("Run Python").click();
    await p.locator("#block-Python pre").waitFor({ timeout: 60000 });
    assert.match(await p.locator("#block-Python pre").innerText(), /Year 5/);
    console.log(
      "Passed desktop search, tracking, model, drag, persistence and Python",
    );
    const api = await p.request.get(url + "/api/filing?ticker=ORCL");
    assert.equal(api.status(), 200);
    assert.equal((await api.json()).cik, "1341439");
    assert.equal(
      (await p.request.get(url + "/api/workspace?resource=research")).status(),
      401,
    );
    assert.equal((await p.request.get(url + "/api/auth")).status(), 200);
    await p.goto(url + "/login");
    await p.getByLabel("Email address").waitFor();
    const m = await browser.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    });
    m.on("pageerror", (e) => errors.push(e.message));
    await m.goto(url + "/?company=ORCL");
    await m.getByRole("heading", { name: "Oracle" }).waitFor();
    await m.getByRole("button", { name: "Track stock" }).click();
    await m.getByRole("button", { name: "On watchlist" }).click();
    await m.getByRole("button", { name: "Untrack ORCL" }).waitFor();
    await m.getByRole("button", { name: "Close search" }).click();
    assert.ok(
      await m.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await m.screenshot({ path: "data/mobile-release.png" });
    console.log(
      "Passed filing endpoint, private route, session, login and mobile watchlist",
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
