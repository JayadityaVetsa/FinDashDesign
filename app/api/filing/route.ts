import { NextRequest } from "next/server";
import { reportFor } from "@/lib/directory";
export async function GET(req: NextRequest) {
  const report = reportFor(req.nextUrl.searchParams.get("ticker") ?? "");
  if (!report)
    return Response.json(
      { error: "No qualifying annual snapshot for this ticker" },
      { status: 404 },
    );
  if (
    process.env.NEXT_PUBLIC_GUEST_ONLY !== "true" &&
    process.env.ANALYSIS_URL
  ) {
    try {
      const response = await fetch(
        process.env.ANALYSIS_URL + "/v1/filings/" + report.ticker,
        { cache: "no-store", signal: AbortSignal.timeout(3000) },
      );
      if (response.ok && response.headers.get("X-Cache") !== "stale") {
        const fresh = await response.json();
        if (
          fresh.ticker === report.ticker &&
          fresh.end >= report.end &&
          fresh.cik === report.cik &&
          fresh.source?.startsWith("https://www.sec.gov/Archives/edgar/data/")
        )
          return Response.json({ ...fresh, name: report.name });
      }
    } catch {
      /* retain the packaged snapshot */
    }
  }
  return Response.json(report);
}
