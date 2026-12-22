import { NextRequest } from "next/server";
import {
  assertSameOrigin,
  sessionFromToken,
  SESSION_COOKIE,
} from "@/lib/server/security";
import { createHmac } from "node:crypto";
async function forward(request: NextRequest) {
  const url = process.env.ANALYSIS_URL,
    secret = process.env.ANALYSIS_SECRET;
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status });
  if (!url || !secret)
    return fail(
      "Run the local analytics stack to use background calculations.",
      503,
    );
  if (request.method === "POST")
    try {
      assertSameOrigin(request);
    } catch {
      return fail("Invalid origin", 403);
    }
  const session = await sessionFromToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  if (!session || session.user.id !== request.headers.get("X-FinDash-User"))
    return fail("Sign in again", 401);
  const prefix = session.user.id + "." + (Date.now() + 60000);
  const token = (scope: string) =>
    prefix +
    "." +
    createHmac("sha256", secret)
      .update(prefix + "." + scope)
      .digest("hex");
  const id = request.nextUrl.searchParams.get("id");
  if (id && !/^[0-9a-f-]{36}$/.test(id)) return fail("Invalid run", 400);
  let body: string | undefined,
    key = "";
  if (request.method === "POST") {
    const raw = await request.text();
    if (raw.length > 128000 || id) return fail("Invalid run", 400);
    try {
      const { requestKey, ...input } = JSON.parse(raw);
      key = requestKey;
      body = JSON.stringify(input);
    } catch {
      return fail("Invalid input", 400);
    }
    if (typeof key !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(key))
      return fail("Invalid key", 400);
  } else if (!id) return fail("Missing run", 400);
  try {
    const res = await fetch(url + "/v1/runs" + (id ? "/" + id : ""), {
      method: request.method,
      body,
      headers: {
        Authorization: token("runs"),
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return fail("Analysis request failed", res.status);
    const data = await res.json();
    return Response.json(
      {
        ...data,
        ...(!id && process.env.EVENTS_URL
          ? { events: process.env.EVENTS_URL, ticket: token("events") }
          : {}),
      },
      { status: res.status, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail("Local analysis unavailable", 503);
  }
}
export { forward as POST, forward as GET };
