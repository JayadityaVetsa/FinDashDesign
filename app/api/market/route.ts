import { NextRequest } from "next/server";
import { sessionFromToken, SESSION_COOKIE } from "@/lib/server/security";
import { getDatabase } from "@/lib/server/database";
import { openKey } from "@/lib/server/provider";
const paths = [
  "/quote",
  "/stock/candle",
  "/company-news",
  "/stock/profile2",
  "/stock/metric",
  "/news",
  "/calendar/earnings",
  "/search",
  "/crypto/symbol",
  "/crypto/candle",
  "/forex/rates",
  "/calendar/ipo",
  "/stock/insider-sentiment",
];
export async function GET(request: NextRequest) {
  const session = await sessionFromToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  if (!session || session.user.id !== request.headers.get("X-FinDash-User"))
    return new Response(null, { status: 401 });
  const params = new URLSearchParams(request.nextUrl.search);
  const path = params.get("endpoint") ?? "";
  if (
    !paths.includes(path) ||
    params.has("token") ||
    params.toString().length > 1000
  )
    return new Response(null, { status: 400 });
  params.delete("endpoint");
  try {
    const sql = await getDatabase(),
      uid = session.user.id;
    const [row] = await sql.query(
      "SELECT finnhub_key FROM findash_profiles WHERE id=$1",
      [uid],
    );
    const token = openKey(String(row.finnhub_key), uid);
    const resp = await fetch(
      "https://finnhub.io/api/v1" + path + "?" + params,
      {
        headers: { "X-Finnhub-Token": token },
        redirect: "error",
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      },
    );
    if (!resp.ok) return new Response(null, { status: resp.status });
    const body = await resp.json();
    if (body?.error) return new Response(null, { status: 403 });
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
