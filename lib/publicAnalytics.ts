import { posts } from "./blog";
import { stockExamples } from "./stockExamples";
import { guides } from "./guides";
/** Explicit allow-list: never collect account routes or URL query/hash data. */
export function publicAnalyticsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (
      ![
        "/",
        "/demo",
        "/revenue-growth-calculator",
        "/login",
        "/guides",
        "/blog",
        ...posts.map(({ slug }) => "/blog/" + slug),
        ...guides.map((g) => "/guides/" + g.slug),
        ...stockExamples.map(([ticker]) => "/stocks/" + ticker),
        "/privacy",
      ].includes(url.pathname)
    )
      return null;
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}
