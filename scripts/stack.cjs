const { spawn, spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { startPostgresGateway } = require("../tests/postgres-gateway.cjs");
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");

async function main() {
  mkdirSync("data", { recursive: true });
  const keyPath = "data/local-encryption.key";
  try {
    writeFileSync(keyPath, randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const env = {
    ...process.env,
    ANALYSIS_SECRET: randomBytes(32).toString("hex"),
    FINDASH_KEY_SECRET: readFileSync(keyPath, "utf8"),
    APP_ORIGIN: "http://localhost:3000",
    ANALYSIS_URL: "http://127.0.0.1:8080",
    EVENTS_URL: "ws://127.0.0.1:8080/v1/events",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const webOnly = process.argv.includes("--web-only");
  const compose = (...args) =>
    spawnSync("docker", ["compose", ...args], { stdio: "inherit", env }).status;
  if (!webOnly && compose("up", "-d", "--build") !== 0)
    throw Error("Docker Compose failed. Use npm run local for web only.");
  let db;
  try {
    db = await startPostgresGateway("data/local-pg");
    if (webOnly) {
      env.ANALYSIS_URL = "";
      env.EVENTS_URL = "";
    }
    await import("./python-assets.mjs");
    const app = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "dev",
        "--webpack",
        "-H",
        "127.0.0.1",
        "-p",
        "3000",
      ],
      { env: { ...env, DATABASE_URL: db.url }, stdio: "inherit" },
    );
    const stop = () => {
      if (!app.killed) app.kill();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    await new Promise((resolve) => app.once("exit", resolve));
  } finally {
    if (db) await db.close();
    if (!webOnly) compose("stop");
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
