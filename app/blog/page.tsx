import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";
import { posts } from "@/lib/blog";

const title = "Finance blog for students and stock researchers";
const description =
  "Learn to read financial statements, calculate growth and compare stocks with worked examples and interactive calculators.";
export const metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { title, description, url: "/blog", type: "website" },
};

export default function Blog() {
  const [feature, ...others] = posts;
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[var(--accent-blue)]">
          FinDash blog
        </p>
        <h1 className="my-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          Finance by example
        </h1>
        <p className="max-w-xl leading-7 text-[var(--text-secondary)]">
          Read the filing, follow the math and try your own numbers.
        </p>
        <Link
          href={"/blog/" + feature.slug}
          className="group mt-10 grid items-center gap-8 rounded-3xl bg-[#103f36] p-7 text-white sm:grid-cols-[1.35fr_1fr] sm:p-10"
        >
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#ace4c8]">
              Worked example · Apple
            </span>
            <h2 className="my-4 text-3xl font-semibold tracking-tight">
              {feature.title}
            </h2>
            <p className="leading-7 text-[#d0e4dc]">{feature.description}</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold group-hover:underline">
              Read the breakdown <ArrowUpRight size={18} />
            </span>
          </div>
          <div className="rounded-2xl bg-[#f2f6ef] p-6 text-[#143e35]">
            <p className="mb-6 text-xs font-semibold uppercase tracking-wider">
              Apple · FY2026 · USD millions
            </p>
            {["Operating cash flow", "Capital spending", "Free cash flow"].map(
              (label, i) => (
                <div
                  key={label}
                  className={
                    "flex flex-wrap items-baseline justify-between gap-1 py-2 " +
                    (i === 2
                      ? "mt-2 border-t border-[#b9cfc3] pt-4 font-bold"
                      : "")
                  }
                >
                  <span className="text-sm">{label}</span>
                  <span className="text-xl tabular-nums">
                    {["$145,097", "− $9,041", "$136,056"][i]}
                  </span>
                </div>
              ),
            )}
          </div>
        </Link>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {others.map((post) => (
            <Link
              key={post.slug}
              href={"/blog/" + post.slug}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-7 hover:border-[var(--accent-blue)]"
            >
              <div className="flex items-center justify-between text-sm font-semibold text-[var(--accent-blue)]">
                {post.topic}
                <ArrowUpRight size={18} />
              </div>
              <h2 className="my-3 text-2xl font-semibold tracking-tight">
                {post.title}
              </h2>
              <p className="leading-7 text-[var(--text-secondary)]">
                {post.description}
              </p>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
