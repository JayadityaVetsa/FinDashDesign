import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";
import { stockExamples } from "@/lib/stockExamples";
import { reportFor } from "@/lib/directory";
import { guides } from "@/lib/guides";
export const metadata: Metadata = {
  title: "Stock research, investment thesis and forecasting guides",
  description:
    "Learn to read a filing, forecast revenue and turn two scenarios into a sourced stock pitch.",
  alternates: { canonical: "/guides" },
};
export default function Guides() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-5 py-12">
        <p className="text-xs uppercase tracking-widest text-[var(--accent-blue)]">
          Learn by doing
        </p>
        <h1 className="mt-3 text-4xl font-semibold">
          Stock research guides and tools
        </h1>
        <p className="mt-5 max-w-2xl leading-7 text-[var(--text-secondary)]">
          Read a filing, test a forecast and write a pitch you can share.
        </p>
        <Link
          href="/revenue-growth-calculator"
          className="mt-6 inline-block font-semibold underline"
        >
          Five-year revenue growth calculator →
        </Link>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {guides.map((guide) => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-6"
            >
              <p className="text-xs text-[var(--text-muted)]">
                {guide.time} read
              </p>
              <h2 className="mt-3 text-xl font-semibold">{guide.title}</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">
                {guide.description}
              </p>
              <p className="mt-4 text-[var(--accent-blue)]">Read guide →</p>
            </Link>
          ))}
        </div>
        <h2 className="mt-10 text-2xl font-semibold">
          Practice with a company filing
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {stockExamples
            .filter(([ticker]) => reportFor(ticker))
            .map(([ticker, name]) => (
              <Link
                className="rounded-lg border border-[var(--border)] px-4 py-2"
                key={ticker}
                href={"/stocks/" + ticker}
              >
                {name}
              </Link>
            ))}
        </div>
        <Link
          href="/demo"
          className="mt-8 inline-block rounded-lg bg-[var(--accent-blue)] px-5 py-3 font-semibold text-white"
        >
          Try it in the demo
        </Link>
      </main>
      <PublicFooter />
    </>
  );
}
