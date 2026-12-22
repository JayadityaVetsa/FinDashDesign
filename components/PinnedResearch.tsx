"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/httpClient";
import { forecast, dollars, type Book } from "@/lib/research";
export default function PinnedResearch({ uid }: { uid: string }) {
  const [book, setBook] = useState<Book>();
  useEffect(() => {
    let open = true;
    apiRequest<{ book: Book }>(
      "workspace?resource=research",
      "GET",
      undefined,
      uid,
    )
      .then((row) => {
        if (open) setBook(row.book);
      })
      .catch(() => {});
    return () => {
      open = false;
    };
  }, [uid]);
  return (
    <div className="flex mb-3 flex-wrap gap-3">
      {book && !book.pages.some((p) => p.pinned && !p.archived) && (
        <Link
          className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-4 text-sm w-full"
          href="/?account=1"
        >
          <span>
            <b>Research notebook</b>
            <span className="mt-1 block text-xs text-[var(--text-secondary)]">
              Open a page and pin your forecast here.
            </span>
          </span>
          <span className="font-medium text-[var(--accent-blue)]">Open ↗</span>
        </Link>
      )}
      {book?.pages
        .filter((p) => p.pinned && !p.archived)
        .map((p) => (
          <Link
            href={"/?saved=" + encodeURIComponent(p.id)}
            key={p.id}
            className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]"
          >
            <b>{p.title} ↗</b>
            <p className="text-xs text-[var(--text-secondary)]">
              Year 5 modeled sales ·{" "}
              {dollars(
                forecast(p.report.sales[2], p.cases[p.active])[4].revenue,
              )}
            </p>
          </Link>
        ))}
    </div>
  );
}
