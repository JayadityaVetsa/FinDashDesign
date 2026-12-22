const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { startPostgresGateway } = require("../tests/postgres-gateway.cjs");
const { createServer } = require("node:net");
const { mkdirSync } = require("node:fs");

async function trial(users) {
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const origin = "http://127.0.0.1:" + port;
  const db = await startPostgresGateway();
  const app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: db.url,
        APP_ORIGIN: origin,
        ALLOW_REGISTRATION: "true",
        NEXT_TELEMETRY_DISABLED: "1",
        ANALYSIS_URL: "",
        EVENTS_URL: "",
      },
    },
  );
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (app.exitCode !== null) throw Error("Start failed");
      try {
        if ((await fetch(origin + "/api/auth")).ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) throw Error("Local server unavailable");
    const k6 = spawn(
      process.env.K6_BIN || "k6",
      [
        "run",
        "--quiet",
        "--no-usage-report",
        "-e",
        "USERS=" + users,
        "-e",
        "ORIGIN=" + origin,
        "-e",
        "FIXTURE=" + randomUUID(),
        "-e",
        "OUT=bench/workspace/" + users + ".json",
        "bench/workspace.js",
      ],
      { windowsHide: true, stdio: "inherit" },
    );
    const [status] = await once(k6, "exit");
    if (status !== 0) throw Error("Workspace benchmark failed");
  } finally {
    app.kill();
    await db.close();
  }
}
async function main() {
  mkdirSync("bench/workspace", { recursive: true });
  for (const users of [10, 50]) await trial(users);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
