// Record a fresh guest session against a loopback-only production server.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { mkdirSync } = require("node:fs");
const { startPostgresGateway } = require("../tests/postgres-gateway.cjs");
async function main() {
  const db = await startPostgresGateway();
  const url = "http://127.0.0.1:3468";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3468",
    ],
    {
      env: {
        ...process.env,
        DATABASE_URL: db.url,
        APP_ORIGIN: url,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      windowsHide: true,
      stdio: "inherit",
    },
  );
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null)
        throw Error("Unable to start walkthrough server");
      try {
        if ((await fetch(url)).ok) break;
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    mkdirSync("docs", { recursive: true });
    browser = await chromium.launch();
    const size = { width: 1440, height: 960 };
    const context = await browser.newContext({
      viewport: size,
      recordVideo: { dir: "data/recordings", size },
    });
    const p = await context.newPage();
    const film = p.video();
    const start = Date.now();
    const until = async (seconds) =>
      p.waitForTimeout(Math.max(0, seconds * 1000 - Date.now() + start));
    const button = (name) => p.getByRole("button", { name, exact: true });
    await p.goto(url);
    await p.waitForSelector("fieldset:not([disabled])");
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "docs/workspace.png" });
    await button("Find a company").click();
    await button("Track ANET").click();
    await button("Track ORCL").click();
    await until(3);
    await button("Close search").click();
    await p.getByText("What changed?", { exact: true }).click();
    await p.locator(".source").scrollIntoViewIfNeeded();
    await until(7);
    await button("Track stock").click();
    await button("Alternative").click();
    await button("Compare cases").click();
    await until(10);
    const growth = p.getByRole("slider").first();
    for (let i = 0; i < 16; i++) await growth.press("ArrowLeft", { delay: 65 });
    await until(14);
    await p
      .getByLabel("Research notes", { exact: true })
      .pressSequentially(
        "What would have to change for sales to grow 8.4% each year?",
        { delay: 40 },
      );
    await until(19);
    await button("Peer comparison").click();
    await until(24);
    await button("DCF valuation").click();
    await until(26);
    await button("Financial statements").click();
    await until(28);
    await p.getByText("Year 5 profit sensitivity").click();
    await until(32);
    await button("Python cell").click();
    await until(34);
    await button("Run Python").click();
    const output = p.locator("#block-Python pre");
    await output.waitFor();
    await output.scrollIntoViewIfNeeded();
    if (!(await output.innerText()).includes("Year 5"))
      throw Error("Unexpected Python result");
    await until(42);
    await p.waitForTimeout(1700);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "smooth" }));
    await until(45);
    await context.close();
    await film.saveAs("docs/walkthrough.webm");
    console.log(
      "Recorded guest session",
      Math.round((Date.now() - start) / 1000),
      "seconds",
    );
  } finally {
    if (browser) await browser.close();
    server.kill();
    await db.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
