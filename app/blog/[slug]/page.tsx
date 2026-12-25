import Example from "../Example";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";
import { posts, published } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { articles } from "../articles";

export const dynamicParams = false;
export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}
type Props = { params: Promise<{ slug: string }> };
async function getPost({ params }: Props) {
  const { slug } = await params;
  return posts.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const { title, description, slug } = await getPost(props);
  const url = "/blog/" + slug;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      publishedTime: published,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Article(props: Props) {
  const post = await getPost(props);
  const { answer, sections, sources, further } = articles[post.slug];
  const url = SITE_URL + "/blog/" + post.slug;
  const org = { "@type": "Organization", name: "FinDash", url: SITE_URL };
  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    author: org,
    publisher: org,
    datePublished: published,
    mainEntityOfPage: url,
    url,
    articleSection: post.topic,
    citation: sources.map(([, href]) => href),
  };
  const i = posts.indexOf(post);
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-5 py-9">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replaceAll("<", "\\u003c"),
          }}
        />
        <article>
          <div className="text-sm font-semibold text-[var(--accent-blue)]">
            <Link href="/blog" className="underline">
              Finance blog
            </Link>{" "}
            / {post.topic}
          </div>
          <h1 className="my-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {post.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            By <Link href="/">FinDash</Link> ·{" "}
            <time dateTime={published}>December 25, 2026</time> · Educational
            example
          </p>
          <p className="my-9 border-l-4 border-[var(--accent-blue)] pl-5 text-xl leading-8">
            {answer}
          </p>
          {sections.map(([heading, ...paragraphs], index) => (
            <section key={heading} className="my-10">
              <h2 className="text-2xl font-semibold tracking-tight">
                {heading}
              </h2>
              {paragraphs.map((text) => (
                <p
                  key={text}
                  className="mt-4 text-[17px] leading-8 text-[var(--text-secondary)]"
                >
                  {text}
                </p>
              ))}
              {index ===
                (post.slug === "how-to-calculate-free-cash-flow" ? 1 : 0) && (
                <Example slug={post.slug} />
              )}
            </section>
          ))}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-6">
            <h2 className="text-lg font-semibold">
              Sources and further reading
            </h2>
            <ul className="mt-3 space-y-3">
              {sources.map(([label, href]) => (
                <li key={href}>
                  <a className="underline underline-offset-4" href={href}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
          {further && (
            <Link
              className="mt-6 inline-block font-semibold underline"
              href={further[0]}
            >
              {further[1]} →
            </Link>
          )}
        </article>
        <nav
          aria-label="Related articles"
          className="mt-12 border-t border-[var(--border)] pt-6"
        >
          <h2 className="mb-4 text-xl font-semibold">Read next</h2>
          {[
            posts[(i + 1) % posts.length],
            posts[(i + posts.length - 1) % posts.length],
          ].map((p) => (
            <Link
              key={p.slug}
              href={"/blog/" + p.slug}
              className="block py-2 hover:underline"
            >
              {p.title} →
            </Link>
          ))}
        </nav>
      </main>
      <PublicFooter />
    </>
  );
}
