import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";
import { stockExamples } from "@/lib/stockExamples";
import { coverageEnd, reportFor } from "@/lib/directory";
import { change, dollars, pct } from "@/lib/research";

export const dynamicParams = false;
export function generateStaticParams() {
  return stockExamples
    .filter(([ticker]) => reportFor(ticker))
    .map(([ticker]) => ({ ticker }));
}
type Props = { params: Promise<{ ticker: string }> };
function example(ticker: string) {
  const entry = stockExamples.find(([symbol]) => ticker === symbol);
  const report = reportFor(ticker);
  if (!entry || !report) notFound();
  return { name: entry[1], question: entry[2], r: report };
}
export async function generateMetadata({ params }: Props) {
  const { ticker } = await params;
  const { name, r, question } = example(ticker);
  return {
    title:
      name +
      " (" +
      r.ticker +
      ") revenue history and FY " +
      r.year +
      " operating margin",
    description:
      name +
      " annual sales, SEC filing and editable five-year forecast. " +
      question,
    alternates: { canonical: "/stocks/" + ticker },
  };
}
export default async function StockPage({ params }: Props) {
  const { name, question, r } = example((await params).ticker);
  const previous = (r.sales[1] / r.sales[0] - 1) * 100;
  const difference = change(r) - previous;
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-5 py-12 leading-7">
        <Link className="underline" href="/guides">
          Stock research guides
        </Link>
        <h1 className="mt-7 text-4xl font-semibold">
          {name} ({r.ticker}) revenue history
        </h1>
        <p className="mt-4">
          In FY {r.year}, {name} reported sales of {dollars(r.sales[2])}, a
          change of {pct(change(r))} from the prior year. Annual growth{" "}
          {difference >= 0 ? "increased" : "decreased"} by{" "}
          {Math.abs(difference).toFixed(2)} percentage points.
        </p>
        <table className="my-6 w-full text-right tabular-nums">
          <thead>
            <tr>
              <th className="text-left">Fiscal year</th>
              <th>Sales (USD M)</th>
              <th>Growth</th>
            </tr>
          </thead>
          <tbody>
            {r.sales.map((v, i) => (
              <tr key={i} className="border-t border-[var(--border)]">
                <th className="py-3 text-left">{r.year - 2 + i}</th>
                <td>
                  {v.toLocaleString("en-US", { maximumFractionDigits: 6 })}
                </td>
                <td>{i ? pct((v / r.sales[i - 1] - 1) * 100) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {r.income !== null && (
          <p>
            FY {r.year} operating margin was{" "}
            {((100 * r.income) / r.sales[2]).toFixed(2)}% (operating income of{" "}
            {dollars(r.income)} divided by sales).
          </p>
        )}
        <div className="my-7 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
          <h2 className="text-xl font-semibold">A question for your thesis</h2>
          <p className="mt-2">{question}</p>
          <p className="mt-3">
            Try a 5% annual growth assumption. After five years that gives{" "}
            {dollars(r.sales[2] * 1.05 ** 5)} in sales. Change the rate and
            compare both paths in your notebook.
          </p>
          <Link
            href={"/?company=" + r.ticker}
            className="mt-5 inline-block rounded-lg bg-[var(--accent-blue)] px-5 py-3 font-semibold text-white"
          >
            Open {name} notebook →
          </Link>
        </div>
        <p>
          <a className="underline" href={r.source}>
            SEC Form 10-K · FY {r.year}
          </a>{" "}
          · Fiscal month ending {r.end.slice(0, 7)}. Bulk coverage through{" "}
          {coverageEnd}.
          {r.accession === "000032019326000026" &&
            " Apple updated separately from its annual filing."}{" "}
          Newer results may exist. Scenarios are educational assumptions.
        </p>
        <Link
          className="mt-5 inline-block underline"
          href="/guides/how-to-write-an-investment-thesis"
        >
          How to write an investment thesis →
        </Link>
      </main>
      <PublicFooter />
    </>
  );
}
