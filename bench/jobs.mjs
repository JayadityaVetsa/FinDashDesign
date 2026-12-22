import { createHmac, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const owner = randomUUID();
const port = Number(process.env.ANALYSIS_PORT ?? 8080);
const base = "127.0.0.1:" + port;
function ticket(user, scope) {
  const prefix = user + "." + (Date.now() + 60000);
  return prefix +
    "." +
    createHmac("sha256", process.env.ANALYSIS_SECRET)
      .update(prefix + "." + scope)
      .digest("hex");
}

async function subscribe(user) {
  const socket = new WebSocket("ws://" + base + "/v1/events");
  const messages = [];
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      reject(Error("Socket handshake timed out"));
    }, 10000);
    socket.onopen = () => socket.send(ticket(user, "events"));
    socket.onerror = () => {
      clearTimeout(timer);
      reject(Error("Socket handshake failed"));
    };
    socket.onmessage = ({ data }) => {
      if (data === "ready") {
        clearTimeout(timer);
        resolve();
      } else messages.push({ id: data, at: performance.now() });
    };
  });
  return { socket, messages };
}
async function request(id, body, key, user = owner) {
  const token = ticket(user, "runs");
  const response = await fetch(
    "http://" + base + "/v1/runs" + (id ? "/" + id : ""),
    {
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
        "Idempotency-Key": key || "none",
      },
    },
  );
  return { status: response.status, data: await response.json() };
}
const primary = await subscribe(owner);
let other;
try {
  other = await subscribe(randomUUID());
  for (const revision of [1, 2]) {
    const key = randomUUID();
    const body = {
      snapshot: "sample",
      revision,
      positions: [
        {
          ticker: "AAPL",
          quantity: 3,
          cost: 90,
          price: 100 * revision,
          alertAbove: 150,
        },
      ],
    };
    const start = performance.now();
    const r = await request("", body, key);
    const accepted = performance.now();
    assert.equal(r.status, 202);
    const id = r.data.id;
    assert.equal((await request("", body, key)).data.id, id);
    assert.equal(
      (await request("", { ...body, revision: 100 }, key)).status,
      409,
    );
    assert.equal(
      (await request(id, undefined, undefined, randomUUID())).status,
      404,
    );
    let result;
    for (let i = 0; i < 30; i++) {
      result = await request(id);
      if (result.data.status === "complete") break;
      await new Promise((res) => setTimeout(res, 500));
    }
    for (
      let i = 0;
      i < 20 && !primary.messages.some((event) => event.id === id);
      i++
    )
      await new Promise((resolve) => setTimeout(resolve, 100));
    const completed = primary.messages.find((event) => event.id === id);
    assert.ok(completed, "Owner received the WebSocket event");
    console.log(
      JSON.stringify({
        revision,
        acceptedMs: Math.round(accepted - start),
        eventMs: Math.round(completed.at - start),
        alerts: result.data.alerts,
      }),
    );
    assert.equal(result.data.result.metrics.value, revision * 300);
    assert.deepEqual(result.data.alerts, revision === 1 ? [] : ["AAPL"]);
  }

  assert.equal(primary.messages.length, 2);
  assert.equal(other.messages.length, 0);
} finally {
  primary.socket.close();
  other?.socket.close();
}
