// The local path makes no AWS calls. The remote path only uses queues from
// the dedicated lab stack and passes temporary credentials to the worker.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const args = process.argv.slice(2);
const remote =
  args.length === 2 && args[0] === "--aws" && /^[\w.-]+$/.test(args[1]);
if (args.length && !remote)
  throw Error(
    "Use no arguments for ElasticMQ or --aws PROFILE for the optional SQS lab.",
  );
const env = {
  ...process.env,
  ANALYSIS_SECRET: randomBytes(32).toString("hex"),
  ANALYSIS_PORT: "18080",
  LAB_QUEUE_URL: "http://queue:9324/000000000000/analysis",
  LAB_ID: "",
  LAB_KEY: "",
  LAB_TOKEN: "",
};
if (remote) {
  const profile = args[1];
  const cli = (...params) =>
    execFileSync(
      "aws",
      [
        ...params,
        "--profile",
        profile,
        "--region",
        "us-east-1",
        "--no-cli-pager",
      ],
      { encoding: "utf8", windowsHide: true },
    ).trim();
  const url = cli(
    "cloudformation",
    "describe-stacks",
    "--stack-name",
    "findash-queue-lab",
    "--query",
    "Stacks[0].Outputs[?OutputKey=='RunQueueUrl'].OutputValue | [0]",
    "--output",
    "text",
  );
  if (
    !/^https:\/\/sqs\.us-east-1\.amazonaws\.com\/\d{12}\/findash-queue-lab-Runs-[A-Za-z0-9_-]+$/.test(
      url,
    )
  )
    throw Error("Expected a dedicated lab queue in us-east-1");
  const creds = JSON.parse(
    cli("configure", "export-credentials", "--format", "process"),
  );
  if (
    !creds.AccessKeyId ||
    !creds.SecretAccessKey ||
    !creds.SessionToken ||
    !(Date.parse(creds.Expiration) > Date.now() + 300000)
  )
    throw Error(
      "Log in again using temporary AWS credentials with at least five minutes remaining.",
    );
  Object.assign(env, {
    LAB_QUEUE_URL: url,
    LAB_ID: creds.AccessKeyId,
    LAB_KEY: creds.SecretAccessKey,
    LAB_TOKEN: creds.SessionToken,
  });
}
const compose = (...params) =>
  execFileSync(
    "docker",
    ["compose", "-f", "infra/queue-lab.compose.yaml", ...params],
    { env, stdio: "inherit", windowsHide: true, timeout: 600000 },
  );
console.log(remote ? "Using real SQS in us-east-1" : "Using local ElasticMQ");
try {
  compose("up", "-d", "--build");
  let healthy = false;
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      const check = await fetch("http://127.0.0.1:18080/actuator/health", {
        signal: AbortSignal.timeout(1500),
      });
      if (check.ok) {
        healthy = true;
        break;
      }
    } catch {}
    await delay(1000);
  }
  if (!healthy) throw Error("Lab worker failed to start");
  execFileSync(process.execPath, ["bench/jobs.mjs"], {
    env: {
      ...process.env,
      ANALYSIS_PORT: env.ANALYSIS_PORT,
      ANALYSIS_SECRET: env.ANALYSIS_SECRET,
    },
    stdio: "inherit",
    windowsHide: true,
    timeout: 75000,
  });
} finally {
  compose("down", "--volumes");
  if (remote) console.log("Delete the CloudFormation stack using docs/aws.md.");
}
