"use client";
import ReorderGrip, { reorder } from "./ReorderGrip";
import { CompanyPicker } from "./StockFinder";
import { reportFor } from "../lib/directory";
import { useState, type RefObject } from "react";
import {
  ArrowRight,
  BookOpen,
  ChartSpline,
  ClipboardList,
  X,
  Plus,
  Check,
  FileText,
  ChevronRight,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import {
  defaultTasks,
  library,
  templates,
  fromTemplate,
  type Page,
  type Report,
} from "@/lib/research";
export const templateIcons = [BookOpen, Star, ClipboardList, ChartSpline];

export function CompanyTile({ report }: { report: Report }) {
  const colors = [
    "#263339",
    "#2879b0",
    "#385ed3",
    "#b96521",
    "#487f20",
    "#bb3549",
    "#2867d9",
    "#ad324b",
    "#225db2",
    "#bd3d38",
  ];
  return (
    <span
      className="company-tile"
      aria-hidden="true"
      style={{
        background:
          colors[library.findIndex((x) => x.ticker === report.ticker)] ??
          colors[report.ticker.charCodeAt(0) % colors.length],
      }}
    >
      {report.name[0]}
    </span>
  );
}
export function Checklist({
  page,
  update,
}: {
  page: Page;
  update: (patch: Partial<Page>) => void;
}) {
  const tasks =
    page.tasks ?? defaultTasks.map((label) => ({ label, done: false }));
  const [draft, setDraft] = useState("");
  return (
    <div className="checklist">
      <small>
        {tasks.filter((t) => t.done).length} of {tasks.length} complete
      </small>
      {tasks.map((t, i) => (
        <div className="row" key={i} data-sort="tasks" data-position={i}>
          <ReorderGrip
            group="tasks"
            label={"task " + (i + 1)}
            index={i}
            count={tasks.length}
            move={(to) => update({ tasks: reorder(tasks, i, to) })}
          />
          <label>
            <input
              type="checkbox"
              checked={t.done}
              onChange={() =>
                update({
                  tasks: tasks.map((item, n) =>
                    n === i ? { ...item, done: !item.done } : item,
                  ),
                })
              }
            />
            <span>{t.label}</span>
          </label>
          <button
            onClick={() => update({ tasks: tasks.filter((_, n) => n !== i) })}
            aria-label={"Remove task " + (i + 1)}
          >
            <X size={14} />
          </button>
        </div>
      ))}
      {tasks.length < 50 && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) {
              update({
                tasks: [...tasks, { label: draft.trim(), done: false }],
              });
              setDraft("");
            }
          }}
        >
          <input
            value={draft}
            aria-label="New task"
            maxLength={300}
            placeholder="Add a research task"
            onChange={(e) => setDraft(e.target.value)}
          />
          <button disabled={!draft.trim()}>
            <Plus size={16} />
            Add task
          </button>
        </form>
      )}
    </div>
  );
}
type DialogRef = RefObject<HTMLDialogElement | null>;
export function NewPage({
  dialog,
  initial,
  create,
}: {
  dialog: DialogRef;
  initial: Report;
  create: (item: Page) => void;
}) {
  const [ticker, choose] = useState(initial.ticker);
  const [template, pick] = useState("research");
  const [title, setTitle] = useState("");
  const report = reportFor(ticker) ?? initial;
  const next = fromTemplate(report, template);
  return (
    <dialog ref={dialog} className="new-page" aria-label="New research page">
      <div className="row">
        <h2>New research page</h2>
        <button
          aria-label="Close new page"
          onClick={() => dialog.current?.close()}
        >
          <X size={17} />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create({
            ...next,
            title: title.trim() || next.title,
            id: crypto.randomUUID(),
          });
          setTitle("");
          dialog.current?.close();
        }}
      >
        <CompanyPicker value={report} onPick={(r) => choose(r.ticker)} />
        <label>
          Page title
          <input
            value={title}
            maxLength={60}
            placeholder={next.title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <p>Choose a starting point</p>
        {templates.map((t, i) => {
          const Icon = templateIcons[i];
          return (
            <button
              key={t.id}
              type="button"
              className="choice template"
              aria-pressed={template === t.id}
              onClick={() => pick(t.id)}
            >
              <Icon size={19} />
              <span>
                {t.label}
                <small>{t.detail}</small>
              </span>
              {template === t.id && <Check size={18} />}
            </button>
          );
        })}
        <button className="primary">
          Create page <ArrowRight size={16} />
        </button>
      </form>
    </dialog>
  );
}

export function Guide({
  dialog,
  onStep,
}: {
  dialog: DialogRef;
  onStep: (n: number) => void;
}) {
  const steps = [
    [
      FileText,
      "Start with the filing",
      "See how sales changed and check the source.",
    ],
    [
      SlidersHorizontal,
      "Try a different future",
      "Adjust the growth rate and watch the dotted line.",
    ],
    [
      Star,
      "Save your thinking",
      "Make a note about what could change your view.",
    ],
  ] as const;
  return (
    <dialog ref={dialog} aria-label="Quick start">
      <div className="row">
        <h2>Your first research page</h2>
        <button
          aria-label="Close quick start"
          onClick={() => dialog.current?.close()}
        >
          <X size={17} />
        </button>
      </div>
      <p>
        Pick a step to try on this page. Your edits stay in this browser until
        you choose to sync them.
      </p>
      {steps.map(([Icon, title, hint], i) => (
        <button
          key={title}
          className="choice template"
          onClick={() => {
            dialog.current?.close();
            onStep(i);
          }}
        >
          <Icon size={18} />
          <span>
            {title}
            <small>{hint}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
    </dialog>
  );
}
