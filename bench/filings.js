import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";
const hits = new Counter("cache_hits");
const shared = new Counter("shared");
const upstream = new Counter("source_reads");
const cold = __ENV.MODE === "cold";
const expectedSales=JSON.parse(open("../backend/src/main/resources/catalog.json")).entries.find(row=>row[0]==="AAPL")[11];
export const options = {
  scenarios: {
    read: cold
      ? { executor: "per-vu-iterations", vus: +__ENV.USERS, iterations: 1 }
      : {
          executor: "constant-vus",
          vus: +__ENV.USERS,
          duration: __ENV.DURATION || "8s",
        },
  },
  thresholds: { http_req_failed: ["rate==0"], checks: ["rate==1"] },
  summaryTrendStats: ["avg", "med", "p(95)", "max"],
};
export default function readFiling() {
  const res = http.get(
    (__ENV.BASE || "http://127.0.0.1:8080") + "/v1/filings/AAPL",
  );
  check(res, {
    "verified sales": (r) => r.status === 200 && r.json("sales.2") === expectedSales,
  });
  hits.add(res.headers["X-Cache"] === "hit" ? 1 : 0);
  shared.add(res.headers["X-Cache"] === "shared" ? 1 : 0);
  upstream.add(["disabled", "miss"].includes(res.headers["X-Cache"]) ? 1 : 0);
  if (!cold) sleep(0.05);
}
export function handleSummary(data) {
  const m = data.metrics;
  const row = {
    mode: __ENV.MODE,
    users: +__ENV.USERS,
    trial: +__ENV.TRIAL,
    requests: m.http_reqs.values.count,
    rps: m.http_reqs.values.rate,
    errors: m.http_req_failed.values.rate,
    p95: m.http_req_duration.values["p(95)"],
    hits: m.cache_hits.values.count,
    shared: m.shared.values.count,
    sourceReads: m.source_reads.values.count,
  };
  return {
    stdout: JSON.stringify(row) + "\n",
    [__ENV.OUT || "bench/latest.json"]: JSON.stringify(row),
  };
}
