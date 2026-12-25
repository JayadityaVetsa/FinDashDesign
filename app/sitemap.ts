import type { MetadataRoute } from "next";
import { posts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";
import { stockExamples } from "@/lib/stockExamples";
import { reportFor } from "@/lib/directory";
import { guides } from "@/lib/guides";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/demo",
    "/guides",
    "/blog",
    ...posts.map(({ slug }) => "/blog/" + slug),
    "/revenue-growth-calculator",
    ...stockExamples
      .filter(([ticker]) => reportFor(ticker))
      .map(([ticker]) => "/stocks/" + ticker),
    ...guides.map((g) => "/guides/" + g.slug),
    "/privacy",
  ].map((path) => ({ url: SITE_URL + path }));
}
