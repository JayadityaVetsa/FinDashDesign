// Structural regression checks only. Never contacts AWS.
const yaml = require("js-yaml");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const schema = yaml.DEFAULT_SCHEMA.extend(
  ["Ref", "GetAtt", "Sub"].map(
    (tag) =>
      new yaml.Type("!" + tag, {
        kind: "scalar",
        construct: (value) => ({ [tag]: value }),
      }),
  ),
);
const plan = yaml.load(fs.readFileSync("infra/aws.yaml", "utf8"), { schema });
function check(value) {
  if (!value || typeof value !== "object") return;
  for (const key of ["Ref", "GetAtt"])
    if (typeof value[key] === "string") {
      const name = value[key].split(".")[0];
      assert.ok(
        name.startsWith("AWS::") ||
          plan.Resources[name] ||
          plan.Parameters[name],
        name,
      );
    }
  Object.values(value).forEach(check);
}
check(plan);
const { Resources: r } = plan;
assert.equal(r.Service.Properties.DesiredCount, 0);
assert.equal(r.Database.Properties.PubliclyAccessible, false);
assert.ok(
  Object.values(r.Exports.Properties.PublicAccessBlockConfiguration).every(
    Boolean,
  ),
);
assert.equal(
  r.Runs.Properties.RedrivePolicy.deadLetterTargetArn.GetAtt,
  "Failed.Arn",
);
const compose = yaml.load(fs.readFileSync("compose.yaml", "utf8"));
for (const svc of Object.values(compose.services))
  for (const port of svc.ports ?? []) assert.match(port, /^127\.0\.0\.1:/);
for (const file of ["prometheus", "alerts"])
  yaml.load(fs.readFileSync("infra/" + file + ".yml", "utf8"));
const recovery = yaml.load(
  fs.readFileSync("bench/recovery.compose.yaml", "utf8"),
);
for (const svc of Object.values(recovery.services))
  for (const port of svc.ports ?? []) assert.match(port, /^127\.0\.0\.1:/);
console.log("Local stack and cloud reference checks passed");

const lab = yaml.load(fs.readFileSync("infra/queue-lab.yaml", "utf8"), {
  schema,
});
assert.equal(Object.keys(lab.Resources).length, 2);
for (const res of Object.values(lab.Resources)) {
  assert.equal(res.Type, "AWS::SQS::Queue");
  assert.equal(res.Properties.SqsManagedSseEnabled, true);
}
assert.equal(
  lab.Resources.Runs.Properties.RedrivePolicy.deadLetterTargetArn.GetAtt,
  "Failed.Arn",
);
assert.equal(lab.Resources.Runs.Properties.RedrivePolicy.maxReceiveCount, 4);
assert.equal(lab.Outputs.RunQueueUrl.Value.Ref, "Runs");
const labCompose = yaml.load(
  fs.readFileSync("infra/queue-lab.compose.yaml", "utf8"),
);
assert.deepEqual(labCompose.services.analytics.ports, ["127.0.0.1:18080:8080"]);
assert.ok(labCompose.services.postgres.tmpfs);
console.log("Queue lab structure passed");
