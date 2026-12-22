"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { createPresetDashboard } from "@/lib/widgetConfig";
import { seedDashboards, updateProfile } from "@/lib/data";
import { apiRequest } from "@/lib/httpClient";
import { CompanyPicker } from "./StockFinder";
import { reportFor } from "@/lib/directory";
import { library, fromTemplate, templates, type Book } from "@/lib/research";
import { errorMessage } from "@/lib/errors";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChartSpline,
  Check,
  ChevronRight,
  Wallet,
} from "lucide-react";
import Mark from "./Mark";
import { templateIcons } from "./Notebook";

export default function OnboardingFlow({
  userId,
  onComplete,
}: {
  userId: string;
  onComplete: () => void;
}) {
  const router = useRouter();
  const [busy, working] = useState(false),
    [error, setError] = useState("");
  const [template, choose] = useState("");
  const [ticker, select] = useState(library[0].ticker);
  const company = reportFor(ticker)!;
  async function start(portfolio = false) {
    if (busy) return;
    working(true);
    setError("");
    try {
      const preset = createPresetDashboard("portfolio");
      await seedDashboards(userId, [
        {
          name: "My portfolio",
          widgets: preset.widgets
            .filter((w) => w.type === "portfolio")
            .map((w) => ({ ...w, w: 12, h: 9 })),
        },
      ]);
      await updateProfile(userId, {
        theme: document.documentElement.classList.contains("dark")
          ? "dark"
          : "light",
      });
      if (portfolio) {
        onComplete();
        return;
      }
      const { revision, book } = await apiRequest<{
        revision: number;
        book: Book;
      }>("workspace?resource=research", "GET", undefined, userId);
      const item = fromTemplate(company, template);
      if (revision === 0)
        await apiRequest(
          "workspace",
          "POST",
          {
            action: "research",
            revision: 0,
            book: { pages: [item], selected: item.id },
          },
          userId,
        );
      router.replace(
        "/?saved=" + encodeURIComponent(revision ? book.selected : item.id),
      );
    } catch (e) {
      setError(errorMessage(e));
      working(false);
    }
  }
  return (
    <main className="welcome">
      <section>
        <Link href="/" className="entry-brand">
          <Mark />
          FinDash
        </Link>
        <div className="landscape">
          <div className="scenery" />
          <h1>
            {template ? "Your first page" : "Where would you like to start?"}
          </h1>
        </div>
        {!template ? (
          <>
            <p>
              Start with one tool. You can use all three for free, without an
              API key.
            </p>
            {(
              [
                [
                  BookOpen,
                  "Research a company",
                  "Read an annual report and write your first notes.",
                  "research",
                ],
                [
                  ChartSpline,
                  "Build a forecast",
                  "Model five years of sales, compare scenarios and run Python.",
                  "model",
                ],
                [
                  Wallet,
                  "Track a portfolio",
                  "Add holdings and bring your own prices to a dashboard.",
                  "portfolio",
                ],
              ] as const
            ).map(([Icon, title, detail, id]) => (
              <button
                key={id}
                className="option"
                disabled={busy}
                onClick={() => (id === "portfolio" ? start(true) : choose(id))}
              >
                <Icon />
                <span>
                  {title}
                  <small>{detail}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </>
        ) : (
          <>
            <button
              disabled={busy}
              className="back"
              onClick={() => {
                choose("");
                setError("");
              }}
            >
              <ArrowLeft size={15} />
              Back to goals
            </button>
            <CompanyPicker
              disabled={busy}
              value={company}
              onPick={(r) => select(r.ticker)}
            />
            <label>Page template</label>
            {templates.map((t, i) => {
              const Icon = templateIcons[i];
              return (
                <button
                  disabled={busy}
                  key={t.id}
                  className="option"
                  aria-pressed={template === t.id}
                  onClick={() => choose(t.id)}
                >
                  <Icon />
                  <span>
                    {t.label}
                    <small>{t.detail}</small>
                  </span>
                  {template === t.id && <Check size={18} />}
                </button>
              );
            })}
            <button className="submit" disabled={busy} onClick={() => start()}>
              Create {company.name} page <ArrowRight size={18} />
            </button>
          </>
        )}
        {busy && <p role="status">Preparing your workspace…</p>}
        {error && <p role="alert">{error}</p>}
        <p className="text-center">
          <Link href="/" className="underline">
            Keep exploring on this device
          </Link>
        </p>
      </section>
    </main>
  );
}
