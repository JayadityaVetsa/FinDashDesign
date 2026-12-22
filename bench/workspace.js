import http from "k6/http";
import { check, sleep } from "k6";
import { Trend } from "k6/metrics";

// Use only with the local disposable gateway created by workspace.cjs.
const origin = __ENV.ORIGIN;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))
  throw Error("Local fixture required");
const users = Number(__ENV.USERS);
const signIn = new Trend("sign_in", true),
  read = new Trend("read_page", true),
  save = new Trend("save_page", true);
const requestHeaders = { "Content-Type": "application/json", Origin: origin };
const password = "Local test " + __ENV.FIXTURE;
export const options = {
  scenarios: {
    workspace: {
      executor: "per-vu-iterations",
      vus: users,
      iterations: 1,
      maxDuration: "3m",
    },
  },
  thresholds: { http_req_failed: ["rate==0"], checks: ["rate==1"] },
  summaryTrendStats: ["med", "p(95)", "max"],
};
function credentials(id) {
  return { email: "reader" + id + "@example.test", password };
}
export function setup() {
  for (let i = 1; i <= users; i++) {
    const res = http.post(
      origin + "/api/auth",
      JSON.stringify({ ...credentials(i), register: true }),
      { headers: requestHeaders, tags: { phase: "setup" } },
    );
    if (res.status !== 200) throw Error("Setup failed " + res.status);
  }
}
export default function workspace() {
  const login = http.post(
    origin + "/api/auth",
    JSON.stringify(credentials(__VU)),
    { headers: requestHeaders },
  );
  signIn.add(login.timings.duration);
  if (
    !check(login, {
      "signed in": (r) =>
        r.status === 200 && r.json("user.email") === credentials(__VU).email,
    })
  )
    return;
  const headers = {
    ...requestHeaders,
    "X-FinDash-User": login.json("user.id"),
  };
  function load() {
    const res = http.get(origin + "/api/workspace?resource=research", {
      headers,
    });
    read.add(res.timings.duration);
    return res.status === 200 ? res.json() : null;
  }
  let copy = load();
  if (!check(copy, { "empty account": (x) => x && x.revision === 0 })) return;
  for (let i = 1; i <= 5; i++) {
    const note = "Private notes for reader " + __VU + ", revision " + i;
    copy.book.pages[0].note = note;
    const post = http.post(
      origin + "/api/workspace",
      JSON.stringify({
        action: "research",
        book: copy.book,
        revision: copy.revision,
      }),
      { headers },
    );
    save.add(post.timings.duration);
    if (
      !check(post, {
        "saved revision": (r) => r.status === 200 && r.json("revision") === i,
      })
    )
      return;
    sleep(0.25);
    copy = load();
    if (
      !check(copy, {
        "read own notes": (x) =>
          x && x.revision === i && x.book.pages[0].note === note,
      })
    )
      return;
  }
}
export function handleSummary(data) {
  const stats = data.metrics;
  const result = {
    users,
    signIn: stats.sign_in.values,
    read: stats.read_page.values,
    save: stats.save_page.values,
    requestsIncludingSetup: stats.http_reqs.values.count,
    checks: stats.checks.values,
    errors: stats.http_req_failed.values.rate,
  };
  return {
    stdout: JSON.stringify(result) + "\n",
    [__ENV.OUT]: JSON.stringify(result, null, 2) + "\n",
  };
}
