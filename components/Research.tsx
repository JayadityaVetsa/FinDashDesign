"use client";
import ResearchExport from "./ResearchExport";
import { track } from "@vercel/analytics";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  Activity,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ListChecks,
  Palette,
  ChevronDown,
  PanelLeft,
  CircleHelp,
  TrendingUp,
  Landmark,
  Percent,
  Banknote,
  Pencil,
  Cloud,
  NotebookPen,
  CheckCheck,
  LogOut,
  Check,
  ChevronRight,
  ClipboardList,
  Code2,
  Columns2,
  Copy,
  Download,
  FileText,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { StockFinder } from "./StockFinder";
import {
  reportFor,
  coverageEnd,
  modelCount,
  tickerCount,
  symbolOf,
} from "@/lib/directory";
import ValuationBlock from "./ValuationBlock";
import ReorderGrip, { reorder } from "./ReorderGrip";
import { blockOrder, fromTemplate, needsMargin } from "@/lib/research";
import Mark from "./Mark";
import { Checklist, CompanyTile, NewPage, Guide } from "./Notebook";
import ThemeToggle from "./ThemeToggle";
import { Model, Chart, Python, Compare, Statements } from "./ResearchBlocks";
import {
  library,
  blocks,
  change,
  dollars,
  pct,
  blank,
  validBook,
  page,
  type Book,
  type Page,
  type Block,
  type Report,
} from "@/lib/research";
import { auth } from "@/lib/authClient";
import { apiRequest } from "@/lib/httpClient";
import "./research.css";

const icons = {
  Chart: TrendingUp,
  Valuation: Banknote,
  Checklist: ListChecks,
  Notes: FileText,
  Model: SlidersHorizontal,
  Python: Code2,
  Compare: Columns2,
  Statements: ClipboardList,
};
const titles = {
  Chart: "Sales outlook",
  Valuation: "DCF valuation",
  Checklist: "Research checklist",
  Notes: "Research notes",
  Model: "Scenario model",
  Python: "Python cell",
  Compare: "Peer comparison",
  Statements: "Financial statements",
};
const introKey = "findash-intro-v1";
const starterSet = library.slice(0, 5).map((c) => reportFor(c.ticker) ?? c);
type Sync = { book: Book; revision: number };
function startDemo(): Book {
  const example = fromTemplate(reportFor("AAPL")!, "pitch");
  example.note =
    "Example thesis\nSales could grow more slowly than last year. Compare 5% annual growth with 10% and check what each implies for year five.\n\nEvidence\nCheck product and services sales in the linked 10-K. Which explains more of the change?\n\nRisk\nWhat happens if the operating margin falls by two points?";
  return { pages: [example], selected: example.id };
}

export default function Research({ demo = false }: { demo?: boolean }) {
  const preview = demo || process.env.NEXT_PUBLIC_GUEST_ONLY === "true";
  const localKey = demo
    ? "findash-research-demo-v1"
    : "findash-research-guest-v1";
  const assumptions = useRef<HTMLDialogElement>(null);
  const exportDialog = useRef<HTMLDialogElement>(null);
  const [intro, setIntro] = useState(true);
  const [guided, setGuided] = useState(demo);
  const [progress, setProgress] = useState<Record<string, string[]>>({});
  const recorded = useRef(new Set<string>());
  function mark(event: string) {
    const key = p.id + "/" + event;
    if (recorded.current.has(key)) return;
    recorded.current.add(key);
    setProgress((old) => ({ ...old, [p.id]: [...(old[p.id] ?? []), event] }));
    if (!demo && !scope && process.env.NEXT_PUBLIC_VERCEL_ENV === "production")
      track(event);
  }
  const newPage = useRef<HTMLDialogElement>(null),
    guide = useRef<HTMLDialogElement>(null),
    styleDialog = useRef<HTMLDialogElement>(null),
    accountDialog = useRef<HTMLDialogElement>(null);
  const [collapsed, collapse] = useState(false);
  const [renaming, rename] = useState(false);
  const [book, setBook] = useState<Book>(demo ? startDemo : blank);
  const [scope, setScope] = useState("");
  const [revision, setRevision] = useState(0);
  const [uid, setUid] = useState("");
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [paused, setPaused] = useState(false);
  const editNumber = useRef(0);
  const savingNow = useRef(false);
  const [info, setInfo] = useState("");
  const [watch, showWatch] = useState(false);
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [removed, setRemoved] = useState<{
    id: string;
    order: Block[];
    texts: Page["texts"];
  } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const search = useRef<HTMLDialogElement>(null),
    add = useRef<HTMLDialogElement>(null),
    sync = useRef<HTMLDialogElement>(null);
  const [remote, setRemote] = useState<Sync | null>(null);
  const [conflict, setConflict] = useState(false);
  const [email, setEmail] = useState("");
  const [storageIssue, setStorageIssue] = useState(false);
  const [checked, setChecked] = useState<{ id: string; at: string }>();
  const checkSequence = useRef(0);
  const [checkedReport, setIncoming] = useState<Report | null>(null);
  const p = book.pages.find((x) => x.id === book.selected)!,
    r = p.report;
  const layout = blockOrder(p);
  const bundled = reportFor(r.ticker);
  const incoming =
    checkedReport?.ticker === r.ticker
      ? checkedReport
      : bundled && bundled.end > r.end && bundled.accession !== r.accession
        ? bundled
        : null;
  const yearsElapsed = incoming ? incoming.year - r.year : 0;
  const expectedSales =
    r.sales[2] * (1 + p.cases[p.active].growth / 100) ** yearsElapsed;
  const done = progress[p.id] ?? [];
  const steps = [
    ["filing_opened", "Read filing"],
    ["forecast_modified", "Edit assumptions"],
    ["scenarios_compared", "Compare cases"],
    ["thesis_started", "Write thesis"],
    ["export_requested", "Export"],
  ];
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.showModal();
      }
      if (
        e.key === "/" &&
        !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        add.current?.showModal();
      }
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", keys);
    let active = true;
    const route = new URLSearchParams(location.search);
    const restoring = !preview && (route.has("saved") || route.has("account"));
    const frame = requestAnimationFrame(() => {
      try {
        const data = JSON.parse(localStorage.getItem(localKey) ?? "null");
        const symbol = new URLSearchParams(location.search).get("company");
        const company = reportFor(symbol ?? "");
        if (symbol && !company && !restoring) {
          setQuery(symbolOf(symbol));
          search.current?.showModal();
        }
        setIntro(demo || (!restoring && !localStorage.getItem(introKey)));
        const start = validBook(data) ? data : demo ? startDemo() : blank();
        if (company) {
          if (
            !start.pages.some((x) => x.id === company.ticker) &&
            start.pages.length < 100
          )
            start.pages.unshift(page(company));
          if (start.pages.some((x) => x.id === company.ticker && !x.archived))
            start.selected = company.ticker;
        }
        if (!restoring) setBook(start);
      } catch {
        setStorageIssue(true);
      }
      if (!restoring) setReady(true);
    });
    if (!preview)
      auth
        .getSession()
        .then(async (s) => {
          if (!active) return;
          if (s) {
            setUid(s.user.id);
            setEmail(s.user.email);
            const params = new URLSearchParams(location.search);
            const saved = params.get("saved");
            if (restoring)
              await apiRequest<Sync>(
                "workspace?resource=research",
                "GET",
                undefined,
                s.user.id,
              )
                .then((data) => {
                  if (!active) return;
                  const symbol = params.get("company");
                  const report = reportFor(symbol ?? "");
                  let current = saved ?? data.book.selected;
                  let changed = false;
                  if (symbol) {
                    const match = data.book.pages.find(
                      (x) =>
                        !x.archived && x.report.ticker === symbolOf(symbol),
                    );
                    if (match) current = match.id;
                    else if (report && data.book.pages.length < 100) {
                      const next = page(report);
                      if (data.book.pages.some((x) => x.id === next.id))
                        next.id = crypto.randomUUID();
                      data.book.pages.unshift(next);
                      current = next.id;
                      changed = true;
                    } else {
                      setQuery(symbolOf(symbol));
                      search.current?.showModal();
                    }
                  }
                  if (
                    data.book.pages.some((x) => x.id === current && !x.archived)
                  ) {
                    setScope(s.user.id);
                    setBook({ ...data.book, selected: current });
                    setRevision(data.revision);
                    setDirty(changed);
                    try {
                      if (localStorage.getItem("findash-recovery-" + s.user.id))
                        setInfo(
                          "There is an unsynced draft on this device. Choose My account → Account pages to recover it.",
                        );
                    } catch {
                      setStorageIssue(true);
                    }
                  } else {
                    location.replace("/?account=1");
                  }
                })
                .catch(() => {
                  if (active) location.replace("/");
                });
          } else if (restoring) location.replace("/login");
        })
        .catch(() => {
          if (restoring && active) location.replace("/");
        })
        .finally(() => {
          if (restoring && active) setReady(true);
        });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keys);
    };
  }, [demo, localKey, preview]);
  useEffect(() => {
    if (!ready) return;
    if (
      !preview &&
      !scope &&
      (new URLSearchParams(location.search).has("saved") ||
        new URLSearchParams(location.search).has("account"))
    )
      return;
    try {
      if (!scope) localStorage.setItem(localKey, JSON.stringify(book));
      else if (dirty)
        localStorage.setItem(
          "findash-recovery-" + scope,
          JSON.stringify({ book, revision }),
        );
    } catch {
      queueMicrotask(() => setStorageIssue(true));
    }
  }, [book, ready, scope, dirty, revision, localKey, preview]);
  useEffect(() => {
    if (!scope) return;
    const verify = () => {
      auth
        .getSession()
        .then((s) => {
          if ((s?.user.id ?? "") !== scope) location.reload();
        })
        .catch(() => {});
    };
    window.addEventListener("focus", verify);
    return () => window.removeEventListener("focus", verify);
  }, [scope]);
  // One write at a time. A response must never replace newer keystrokes.
  useEffect(() => {
    if (!scope || !dirty) return;
    const beforeLeave = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeLeave);
    return () => window.removeEventListener("beforeunload", beforeLeave);
  }, [scope, dirty]);
  useEffect(() => {
    if (!scope || !dirty || paused || pending || syncing || conflict) return;
    const timeout = setTimeout(async () => {
      if (savingNow.current) return;
      savingNow.current = true;
      setPending(true);
      const generation = editNumber.current;
      try {
        const saved = await apiRequest<Sync>(
          "workspace",
          "POST",
          { action: "research", book, revision },
          scope,
        );
        setRevision(saved.revision);
        if (editNumber.current === generation) {
          setDirty(false);
          history.replaceState(
            null,
            "",
            "/?saved=" + encodeURIComponent(book.selected),
          );
          try {
            localStorage.removeItem("findash-recovery-" + scope);
          } catch {}
        }
      } catch (e) {
        setPaused(true);
        setInfo(
          (e as Error).message +
            " Autosave paused. Choose Save to retry or resolve a conflict.",
        );
      } finally {
        setPending(false);
        savingNow.current = false;
      }
    }, 1400);
    return () => clearTimeout(timeout);
  }, [scope, dirty, paused, pending, syncing, conflict, book, revision]);
  function edit(fn: (old: Book) => Book) {
    editNumber.current++;
    setBook(fn);
    setDirty(true);
    if (!paused) setInfo("");
  }
  function update(patch: Partial<Page>) {
    if (patch.cases && patch.active === undefined) mark("forecast_modified");
    edit((old) => ({
      ...old,
      pages: old.pages.map((item) =>
        item.id === p.id ? { ...item, ...patch } : item,
      ),
    }));
  }
  function select(item: Page) {
    rename(false);
    if (book.pages.length >= 100 && !book.pages.some((x) => x.id === item.id)) {
      setInfo("Page limit reached. Export your work first.");
      return;
    }
    if (!demo && !scope && new URLSearchParams(location.search).has("company"))
      history.replaceState(null, "", "/");
    setQuery("");
    setMenu(false);
    search.current?.close();
    setRemoved(null);
    checkSequence.current++;
    setIncoming(null);
    edit((old) => ({
      ...old,
      selected: item.id,
      pages: old.pages.some((x) => x.id === item.id)
        ? old.pages.map((x) => (x.id === item.id ? item : x))
        : [item, ...old.pages],
    }));
    window.scrollTo({ top: 0 });
  }
  function openReport(report: Report) {
    mark("company_selected");
    const existing = book.pages.find((item) => item.id === report.ticker);
    select(
      existing && !existing.archived
        ? existing
        : {
            ...page(report),
            id: existing ? crypto.randomUUID() : report.ticker,
          },
    );
  }
  function insert(block: Block) {
    if (!layout.includes(block)) {
      if (block === "Valuation") mark("valuation_added");
      setRemoved(null);
      const order = [...layout, block];
      if (block === "Chart") {
        order.pop();
        order.unshift(block);
      }
      if (block === "Model" && order[0] === "Chart") {
        order.pop();
        order.splice(1, 0, block);
      }
      update({
        layoutVersion: 2,
        order,
        ...(block.startsWith("Text-")
          ? { texts: { ...p.texts, [block]: { title: "", body: "" } } }
          : {}),
      });
    }
    add.current?.close();
    setTimeout(
      () =>
        document
          .getElementById("block-" + block)
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      60,
    );
  }
  function move(index: number, dir: number) {
    setRemoved(null);
    update({ layoutVersion: 2, order: reorder(layout, index, index + dir) });
  }
  async function checkReport() {
    const sequence = ++checkSequence.current;
    setIncoming(null);
    setInfo("Checking available snapshots…");
    try {
      const next = await apiRequest<Report>("filing?ticker=" + r.ticker);
      if (sequence !== checkSequence.current) return;
      setChecked({ id: p.id, at: new Date().toLocaleString() });
      if (next.end < r.end) {
        setInfo("Your saved report is newer than the bundled snapshot.");
      } else if (next.ticker === r.ticker && next.accession !== r.accession) {
        setIncoming(next);
        setInfo(
          `FY ${r.year} → FY ${next.year} · Sales ${dollars(r.sales[2])} → ${dollars(next.sales[2])}. Your original page and assumptions stay unchanged.`,
        );
      } else
        setInfo(
          "This is the newest bundled snapshot. Open EDGAR for recent filings.",
        );
    } catch {
      if (sequence !== checkSequence.current) return;
      setInfo("Refresh unavailable. Your dated snapshot is still here.");
    }
  }
  async function fetchBook() {
    try {
      setSyncing(true);
      setRemote(
        await apiRequest<Sync>(
          "workspace?resource=research",
          "GET",
          undefined,
          uid,
        ),
      );
      sync.current?.showModal();
    } catch {
      setInfo(
        "Could not open your account. Your local page is still available.",
      );
    } finally {
      setSyncing(false);
    }
  }
  function activate(s: Sync) {
    setPaused(false);
    editNumber.current++;
    setScope(uid);
    setRevision(s.revision);
    setBook(s.book);
    history.replaceState(
      null,
      "",
      "/?saved=" + encodeURIComponent(s.book.selected),
    );
    setDirty(false);
    setConflict(false);
    setInfo("");
    setRemoved(null);
    checkSequence.current++;
    setIncoming(null);
    sync.current?.close();
  }
  async function save(data: Book, version: number) {
    if (savingNow.current) return;
    const generation = editNumber.current;
    savingNow.current = true;
    try {
      setSyncing(true);
      const saved = await apiRequest<Sync>(
        "workspace",
        "POST",
        { action: "research", book: data, revision: version },
        uid,
      );
      if (scope && editNumber.current !== generation) {
        setRevision(saved.revision);
        return;
      }
      activate(saved);
      try {
        localStorage.removeItem("findash-recovery-" + uid);
      } catch {}
    } catch (e) {
      setPaused(true);
      sync.current?.close();
      setInfo((e as Error).message + " Export a copy or retry.");
      if ((e as Error).message.includes("revision")) {
        setConflict(true);
        await fetchBook();
      }
    } finally {
      savingNow.current = false;
      setSyncing(false);
    }
  }
  function copyToRemote() {
    if (!remote) return;
    const item = { ...p, id: crypto.randomUUID(), title: p.title + " · copy" };
    void save(
      {
        ...remote.book,
        tracked: [
          ...(remote.book.tracked ?? []),
          ...(book.tracked ?? []).filter(
            (t) =>
              t.ticker === p.report.ticker &&
              !remote.book.tracked?.some((x) => x.ticker === t.ticker),
          ),
        ].slice(0, 200),
        selected: item.id,
        pages: [item, ...(remote.revision ? remote.book.pages : [])],
      },
      remote.revision,
    );
  }
  function recover() {
    try {
      const draft = JSON.parse(
        localStorage.getItem("findash-recovery-" + uid) ?? "null",
      );
      if (!validBook(draft?.book)) throw Error();
      activate(draft);
      setPaused(true);
      setInfo("Draft recovered. Choose Save to sync it.");
      setDirty(true);
    } catch {
      sync.current?.close();
      setInfo("No valid account draft on this device.");
    }
  }
  const currentPages = book.pages.filter((item) => !item.archived);
  const archived = book.pages.filter((item) => item.archived);
  function archive() {
    const next = currentPages.find((item) => item.id !== p.id);
    if (!next) return;
    setRemoved(null);
    checkSequence.current++;
    setIncoming(null);
    edit((old) => ({
      ...old,
      selected: next.id,
      pages: old.pages.map((item) =>
        item.id === p.id ? { ...item, archived: true } : item,
      ),
    }));
    window.scrollTo({ top: 0 });
  }
  const growth = change(r);
  const following = book.tracked?.some((t) => t.ticker === r.ticker) ?? false;
  function tour(i: number) {
    if (i === 1 && window.matchMedia("(max-width:800px)").matches) {
      assumptions.current?.showModal();
      return;
    }
    if (i === 0) {
      if (!layout.includes("Chart")) {
        insert("Chart");
        return;
      }
      const details =
        document.querySelector<HTMLDetailsElement>(".source details");
      if (details) {
        details.open = true;
        details.scrollIntoView({ behavior: "smooth", block: "center" });
        details.querySelector("summary")?.focus({ preventScroll: true });
      }
    } else {
      insert(i === 1 ? "Model" : "Notes");
      setTimeout(
        () =>
          document
            .querySelector<HTMLElement>(
              i === 1 ? "#block-Model input" : "#block-Notes textarea",
            )
            ?.focus({ preventScroll: true }),
        100,
      );
    }
  }
  const cover = p.cover ?? "lake";
  return (
    <div className={"research" + (collapsed ? " folded" : "")} inert={!ready}>
      <header>
        <button
          className="mobile"
          aria-label="Toggle pages"
          onClick={() => setMenu(!menu)}
        >
          <Menu size={19} />
        </button>
        <div className="brand">
          <Mark /> FinDash
          <button
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => collapse(!collapsed)}
            className="fold"
          >
            <PanelLeft size={17} />
          </button>
        </div>
        <button
          className="search"
          aria-label="Find a company"
          onClick={() => search.current?.showModal()}
        >
          <Search size={16} />
          <span>Search stocks and pages</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav>
          <button className="wide" onClick={() => guide.current?.showModal()}>
            <CircleHelp size={16} /> Quick start
          </button>
          <ThemeToggle />
          {preview ? (
            <Link href="/privacy" className="account">
              Device only
            </Link>
          ) : uid ? (
            <button
              disabled={pending || syncing}
              className="account"
              onClick={() => accountDialog.current?.showModal()}
              aria-label="My account"
            >
              <span className="avatar">{email[0]?.toUpperCase()}</span> My
              account <ChevronDown size={14} />
            </button>
          ) : (
            <>
              <Link href="/login" className="account">
                Sign in
              </Link>
              <Link className="primary wide" href="/login?mode=signup">
                Create account
              </Link>
            </>
          )}
        </nav>
      </header>
      <div className="layout">
        {menu && (
          <button
            className="shade"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          />
        )}
        <aside className={menu ? "visible" : ""}>
          <button
            className="make-page"
            onClick={() => newPage.current?.showModal()}
          >
            <Plus size={17} /> New page
          </button>
          <div className="caption">Workspace</div>
          <button
            className="chosen"
            onClick={() => {
              setMenu(false);
              window.scrollTo({ top: 0 });
            }}
          >
            <BookOpen size={16} />
            Research
          </button>
          {!preview && (
            <Link href="/dashboard">
              <LayoutDashboard size={16} />
              My dashboards
            </Link>
          )}
          <button
            onClick={() => {
              showWatch(true);
              setMenu(false);
              search.current?.showModal();
            }}
          >
            <TrendingUp size={16} /> Stock watchlist{" "}
            <span className="end">{book.tracked?.length ?? 0}</span>
          </button>
          <Link href={demo ? "/" : "/demo"}>
            <Activity size={16} />
            {demo ? "My research" : "Research demo"}
          </Link>
          <button
            className="mobile tour-btn"
            onClick={() => {
              setMenu(false);
              guide.current?.showModal();
            }}
          >
            <CircleHelp size={16} /> Quick start
          </button>
          <div className="caption row">
            {scope ? "Account pages" : "My pages"}{" "}
            <button
              aria-label="Add page"
              onClick={() => newPage.current?.showModal()}
            >
              <Plus size={16} />
            </button>
          </div>
          {currentPages.map((item, index) => (
            <div
              data-sort="pages"
              data-position={index}
              key={item.id}
              className="page-row"
              data-active={p.id === item.id}
            >
              <ReorderGrip
                group="pages"
                label={item.title}
                index={index}
                count={currentPages.length}
                move={(to) =>
                  edit((old) => ({
                    ...old,
                    pages: [...reorder(currentPages, index, to), ...archived],
                  }))
                }
              />
              <button
                onClick={() => select(item)}
                aria-current={p.id === item.id}
              >
                <NotebookPen size={15} />
                <span>{item.title || item.report.name}</span>
              </button>
            </div>
          ))}
          {archived.length > 0 && (
            <details className="archived">
              <summary>
                <Archive size={15} />
                Archived ({archived.length})
              </summary>
              {archived.map((item) => (
                <button
                  key={item.id}
                  aria-label={"Restore " + item.title}
                  onClick={() => select({ ...item, archived: false })}
                >
                  <ArchiveRestore size={15} />
                  <span>{item.title}</span>
                </button>
              ))}
            </details>
          )}
          <div className="caption">Starred pages</div>
          {book.pages
            .filter((q) => q.watched && !q.archived)
            .map((q) => (
              <button key={q.id} onClick={() => select(q)}>
                <Star size={14} />
                {q.title}
              </button>
            ))}
          {!currentPages.some((q) => q.watched) && (
            <p>Star a page to follow it here.</p>
          )}
          <div className="caption">Explore companies</div>
          {starterSet.map((x) => (
            <button key={x.ticker} onClick={() => openReport(x)}>
              <CompanyTile report={x} />
              <span>{x.name}</span>
              <span className="end">{x.ticker}</span>
            </button>
          ))}
          <button className="quiet" onClick={() => search.current?.showModal()}>
            {modelCount.toLocaleString("en-US")} models ·{" "}
            {tickerCount.toLocaleString("en-US")} symbols
            <ChevronRight size={14} />
          </button>
          <Link href="/guides" className="help-link">
            <BookOpen size={16} /> Beginner guides
          </Link>
        </aside>
        <main>
          <div className="row crumbs">
            <span>
              Research <ChevronRight size={13} />
              {r.ticker}
            </span>
            <div className="actions">
              <small
                role="status"
                title={
                  scope ? "Saved in your account" : "Saved only in this browser"
                }
              >
                {scope ? <Cloud size={14} /> : <CheckCheck size={15} />}
                {storageIssue
                  ? "Storage unavailable"
                  : scope
                    ? dirty
                      ? pending || syncing
                        ? "Saving…"
                        : paused
                          ? "Unsynced"
                          : "Editing…"
                      : "Saved"
                    : "Saved on device"}
              </small>
              {uid && (
                <button
                  disabled={syncing || pending}
                  onClick={() => (scope ? save(book, revision) : fetchBook())}
                  title={
                    scope
                      ? "Save all changes to this account"
                      : "Copy this page or open your saved pages"
                  }
                  className={scope && dirty ? "needs-save" : undefined}
                >
                  {scope ? "Save" : "Account sync"}
                </button>
              )}
              {scope && (
                <button
                  disabled={syncing}
                  onClick={() => update({ pinned: !p.pinned })}
                >
                  {p.pinned ? "Unpin" : "Pin to dashboard"}
                </button>
              )}
              <button
                aria-label="Change cover"
                title="Change cover"
                onClick={() => styleDialog.current?.showModal()}
              >
                <Palette size={16} />
              </button>
              <button
                aria-label="Export page"
                title="Export PDF, Markdown, CSV or JSON"
                onClick={() => exportDialog.current?.showModal()}
              >
                <Download size={16} />
              </button>
              <button
                aria-label="Duplicate page"
                title="Duplicate page"
                onClick={() =>
                  select({
                    ...p,
                    id: crypto.randomUUID(),
                    title: p.title + " copy",
                  })
                }
              >
                <Copy size={16} />
              </button>
              <button
                className="primary"
                disabled={syncing}
                onClick={() => add.current?.showModal()}
              >
                <Plus size={16} /> Add block
              </button>
            </div>
          </div>
          {intro && (
            <div className="research-intro">
              <div className="row">
                <strong>
                  {demo
                    ? "Stock pitch demo · Separate browser draft"
                    : "Your free workspace for stock research"}
                </strong>
                {demo ? (
                  <Link href="/">My notebook →</Link>
                ) : (
                  <button
                    aria-label="Dismiss introduction"
                    onClick={() => {
                      setIntro(false);
                      try {
                        localStorage.setItem(introKey, "done");
                      } catch {
                        setStorageIssue(true);
                      }
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {!guided ? (
                <>
                  <p>
                    Explore {r.name} or search for another company. Test a
                    forecast and write a thesis. No account required.
                  </p>
                  <div className="intro-actions">
                    <button
                      className="primary"
                      onClick={() => {
                        setGuided(true);
                        mark("research_started");
                      }}
                    >
                      Start guided research
                    </button>
                    <button onClick={() => newPage.current?.showModal()}>
                      Browse templates
                    </button>
                  </div>
                </>
              ) : (
                <div className="intro-actions">
                  {steps.map(([event, label], i) => (
                    <button
                      key={event}
                      onClick={() => {
                        if (i === 4) exportDialog.current?.showModal();
                        else if (i === 2) {
                          const button =
                            document.querySelector<HTMLButtonElement>(
                              ".compare-lines",
                            );
                          if (!button) return insert("Chart");
                          if (button.getAttribute("aria-pressed") !== "true")
                            button.click();
                          button.scrollIntoView({ block: "center" });
                        } else tour(i === 3 ? 2 : i);
                      }}
                    >
                      {done.includes(event) ? <Check size={15} /> : i + 1}{" "}
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {info && (
            <p className="notice" role="status">
              {info}
            </p>
          )}
          {incoming && (
            <div className="research-intro">
              <strong>
                New filing · FY {incoming.year} sales{" "}
                {dollars(incoming.sales[2])}
              </strong>
              {yearsElapsed > 0 && yearsElapsed <= 5 && (
                <p>
                  Your {p.active ? "alternative" : "base"} case from FY {r.year}{" "}
                  projects {dollars(expectedSales)} for FY {incoming.year}.
                  Reported sales were{" "}
                  {dollars(Math.abs(incoming.sales[2] - expectedSales))}{" "}
                  {incoming.sales[2] >= expectedSales ? "above" : "below"} that
                  estimate.
                </p>
              )}
              <button
                className="primary"
                disabled={syncing}
                onClick={() =>
                  select({
                    ...p,
                    report: incoming,
                    id: crypto.randomUUID(),
                    title: p.title + " · " + incoming.year,
                  })
                }
              >
                Open FY {incoming.year} in a copy · Keep original
              </button>
            </div>
          )}
          <fieldset disabled={!ready || syncing} key={p.id}>
            <div className={"row heading landscape " + cover}>
              <div className="scenery" aria-hidden="true" />
              <div>
                <div className="identity">
                  {renaming ? (
                    <input
                      autoFocus
                      aria-label="Page name"
                      maxLength={60}
                      value={p.title}
                      onChange={(e) => update({ title: e.target.value })}
                      onBlur={() => {
                        if (!p.title.trim()) update({ title: r.name });
                        rename(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "Escape")
                          e.currentTarget.blur();
                      }}
                    />
                  ) : (
                    <h1>
                      <button title="Rename page" onClick={() => rename(true)}>
                        {p.title || r.name}
                      </button>
                    </h1>
                  )}
                  <button
                    aria-label={p.watched ? "Unwatch page" : "Watch page"}
                    aria-pressed={p.watched}
                    onClick={() => update({ watched: !p.watched })}
                  >
                    <Star
                      size={20}
                      fill={p.watched ? "currentColor" : "none"}
                    />
                  </button>
                </div>
                <span className="subtle">
                  <b>{r.ticker}</b> {r.sector} <i /> FY {r.year} snapshot
                  <button
                    className="follow-company"
                    aria-pressed={following}
                    onClick={() => {
                      if (!following) {
                        if ((book.tracked?.length ?? 0) >= 200) {
                          setInfo(
                            "Watchlist full. Remove a symbol to add another.",
                          );
                          return;
                        }
                        edit((old) => ({
                          ...old,
                          tracked: [
                            { ticker: r.ticker },
                            ...(old.tracked ?? []),
                          ],
                        }));
                      } else {
                        showWatch(true);
                        search.current?.showModal();
                      }
                    }}
                  >
                    {following ? <Check size={14} /> : <Plus size={14} />}
                    {following ? "On watchlist" : "Track stock"}
                  </button>
                </span>
              </div>
            </div>
            <section className="summary">
              <div>
                <span>
                  <Banknote />
                  Annual sales
                </span>
                <strong>{dollars(r.sales[2])}</strong>
              </div>
              <div>
                <span>
                  <TrendingUp />
                  Yearly change
                </span>
                <strong className={growth >= 0 ? "up" : "down"}>
                  {pct(growth)}
                </strong>
              </div>
              <div>
                <span>
                  <Landmark />
                  Operating income
                </span>
                <strong>{r.income === null ? "—" : dollars(r.income)}</strong>
              </div>
              <div>
                <span>
                  <Percent />
                  Operating margin
                </span>
                <strong>
                  {r.income === null
                    ? "—"
                    : ((100 * r.income) / r.sales[2]).toFixed(2) + "%"}
                </strong>
              </div>
            </section>
            <div className="evidence-bar">
              <small>
                Saved FY {r.year} · Bulk filings through {coverageEnd}
                {r.accession === "000032019326000026" &&
                  " · Apple updated separately"}
              </small>
              <button
                onClick={() => {
                  const citation =
                    r.ticker +
                    " FY " +
                    r.year +
                    " · Sales $" +
                    r.sales[2].toLocaleString("en-US", {
                      maximumFractionDigits: 6,
                    }) +
                    "M (" +
                    pct(growth) +
                    " YoY) · " +
                    r.source;
                  const note = [p.note, citation].filter(Boolean).join("\n\n");
                  if (note.length > 20000)
                    return setInfo("Shorten your notes to add this citation.");
                  update({ note });
                  insert("Notes");
                }}
              >
                <Plus size={14} /> Cite sales in notes
              </button>
              <button className="mobile" onClick={() => tour(1)}>
                Edit assumptions
              </button>
            </div>
            <div className="gridbook">
              {layout.map((block, index) => {
                const kind = block.startsWith("Text-")
                  ? "Notes"
                  : (block as keyof typeof icons);
                const Icon = icons[kind];
                const text = p.texts?.[block];
                const title = text
                  ? text.title || "Text section"
                  : titles[kind];
                const side = block === "Model" && layout[index - 1] === "Chart";
                return (
                  <section
                    id={"block-" + block}
                    key={block}
                    data-sort="blocks"
                    data-position={index}
                    className={
                      "paper " +
                      (block === "Chart" ? "source" : side ? "side" : "full")
                    }
                  >
                    <div className="row blockhead">
                      <h2>
                        <ReorderGrip
                          group="blocks"
                          label={title}
                          count={layout.length}
                          index={index}
                          move={(to) => move(index, to - index)}
                        />
                        <Icon size={16} />
                        {title}
                      </h2>
                      <div className="actions">
                        <button
                          aria-label={"Move " + block + " up"}
                          disabled={!index}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          aria-label={"Move " + block + " down"}
                          disabled={index === layout.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          aria-label={"Remove " + block}
                          onClick={() => {
                            setRemoved({
                              id: p.id,
                              order: layout,
                              texts: p.texts,
                            });
                            const texts = { ...p.texts };
                            delete texts[block];
                            update({
                              layoutVersion: 2,
                              order: layout.filter((x) => x !== block),
                              texts,
                            });
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {block === "Chart" ? (
                      <>
                        <Chart
                          page={p}
                          onCompare={() => mark("scenarios_compared")}
                        />
                        <details>
                          <summary>What changed?</summary>
                          <p>
                            Sales {growth >= 0 ? "rose" : "fell"} by{" "}
                            {dollars(Math.abs(r.sales[2] - r.sales[1]))} from FY{" "}
                            {r.year - 1} to FY {r.year}. Divide the difference
                            by prior sales of {dollars(r.sales[1])} to get{" "}
                            {pct(growth)}.
                          </p>
                          <p>
                            {r.sales
                              .map(
                                (v, i) =>
                                  "FY " +
                                  (r.year - 2 + i) +
                                  " · $" +
                                  v.toLocaleString("en-US") +
                                  "M",
                              )
                              .join(" / ")}
                          </p>
                          {r.ticker === "AAPL" && r.year === 2024 && (
                            <p>
                              Apple reported 53 weeks in FY 2023 and 52 in FY
                              2024. This compares the full fiscal years.
                            </p>
                          )}
                          <p>
                            {r.line} · USD millions ·{" "}
                            {r.source.endsWith("-index.htm")
                              ? "Fiscal month ending " +
                                r.end.slice(0, 7) +
                                " (bulk data uses month-end dates)"
                              : "Fiscal year ended " + r.end}
                            . The annual report may round percentages. Missing
                            figures show a dash.
                          </p>
                          <a
                            href={
                              "https://www.sec.gov/edgar/browse/?CIK=" + r.cik
                            }
                            target="_blank"
                            rel="noreferrer"
                          >
                            All filings and quarterly reports ↗
                          </a>{" "}
                          ·{" "}
                          <button onClick={checkReport}>Check snapshot</button>
                          {checked?.id === p.id && (
                            <p>Library checked {checked.at}</p>
                          )}
                        </details>
                        <a
                          className="quiet"
                          onClick={() => mark("filing_opened")}
                          href={r.source}
                          target="_blank"
                          rel="noreferrer"
                        >
                          SEC · FY {r.year} Form 10-K <ArrowUpRight size={14} />
                        </a>
                      </>
                    ) : text ? (
                      <div className="free-text">
                        <input
                          aria-label="Section title"
                          maxLength={80}
                          placeholder="Name this section"
                          value={text.title}
                          onChange={(e) =>
                            update({
                              texts: {
                                ...p.texts,
                                [block]: { ...text, title: e.target.value },
                              },
                            })
                          }
                        />
                        <textarea
                          aria-label="Section text"
                          maxLength={20000}
                          placeholder="Write a thesis, questions or sources…"
                          value={text.body}
                          onChange={(e) =>
                            update({
                              texts: {
                                ...p.texts,
                                [block]: { ...text, body: e.target.value },
                              },
                            })
                          }
                        />
                      </div>
                    ) : (block === "Valuation" ||
                        block === "Statements" ||
                        block === "Python") &&
                      needsMargin(r, p.cases[p.active]) ? (
                      <button onClick={() => tour(1)}>
                        Set a target margin in Scenario model to continue →
                      </button>
                    ) : block === "Model" ? (
                      <Model page={p} update={update} />
                    ) : block === "Valuation" ? (
                      <ValuationBlock page={p} update={update} />
                    ) : block === "Checklist" ? (
                      <Checklist page={p} update={update} />
                    ) : block === "Python" ? (
                      <Python page={p} update={update} />
                    ) : block === "Compare" ? (
                      <Compare page={p} update={update} />
                    ) : block === "Statements" ? (
                      <Statements page={p} />
                    ) : (
                      <textarea
                        aria-label="Research notes"
                        maxLength={20000}
                        placeholder="Write your thesis, or type / on an empty line to add a block…"
                        onKeyDown={(e) => {
                          if (
                            e.key === "/" &&
                            e.currentTarget.value
                              .slice(0, e.currentTarget.selectionStart)
                              .split("\n")
                              .at(-1) === ""
                          ) {
                            e.preventDefault();
                            add.current?.showModal();
                          }
                        }}
                        value={p.note}
                        onChange={(e) => {
                          if (e.target.value.trim()) mark("thesis_started");
                          update({ note: e.target.value });
                        }}
                      />
                    )}
                  </section>
                );
              })}
            </div>
            <div className="actions shortcuts">
              {removed?.id === p.id && (
                <button
                  onClick={() => {
                    update({
                      layoutVersion: 2,
                      order: removed.order,
                      texts: removed.texts,
                    });
                    setRemoved(null);
                  }}
                >
                  Undo removal
                </button>
              )}
              {blocks
                .filter((k) => !layout.includes(k))
                .map((k) => (
                  <button key={k} onClick={() => insert(k)}>
                    <Plus size={14} />
                    {titles[k]}
                  </button>
                ))}
            </div>
            <details>
              <summary>Page settings</summary>
              {currentPages.length > 1 && (
                <button onClick={archive}>
                  <Archive size={15} /> Archive page
                </button>
              )}
              <label>
                Title{" "}
                <input
                  maxLength={60}
                  value={p.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              {scope && (
                <button
                  onClick={() => {
                    history.replaceState(null, "", "/");
                    location.reload();
                  }}
                >
                  Return to device pages
                </button>
              )}
            </details>
          </fieldset>
          <footer>
            Historical filings · Scenarios are your assumptions.{" "}
            <Link href="/blog">Finance blog</Link> ·{" "}
            <Link href="/demo/portfolio">Portfolio demo</Link> ·{" "}
            <Link href="/privacy">Privacy</Link> ·{" "}
            <a href="https://github.com/JayadityaVetsa/FinDashDesign">
              GitHub ↗
            </a>
          </footer>
        </main>
      </div>
      <dialog
        ref={assumptions}
        className="assumptions"
        aria-label="Edit assumptions"
      >
        <div className="row">
          <h2>{r.ticker} · Year 5 sales</h2>
          <strong>
            {dollars(r.sales[2] * (1 + p.cases[p.active].growth / 100) ** 5)}
          </strong>
        </div>
        <Model page={p} update={update} />
        <button
          className="primary"
          onClick={() => assumptions.current?.close()}
        >
          Done
        </button>
      </dialog>
      <ResearchExport
        dialog={exportDialog}
        page={p}
        onExport={() => mark("export_requested")}
      />
      <NewPage key={r.ticker} dialog={newPage} initial={r} create={select} />
      <Guide dialog={guide} onStep={tour} />
      <dialog ref={styleDialog} aria-label="Page cover">
        <div className="row">
          <h2>Page cover</h2>
          <button
            aria-label="Close covers"
            onClick={() => styleDialog.current?.close()}
          >
            <X size={16} />
          </button>
        </div>
        <div className="cover-options">
          {(["lake", "dusk", "coast", "plain"] as const).map((name, i) => (
            <button
              key={name}
              aria-pressed={cover === name}
              className={name}
              onClick={() => {
                update({ cover: name });
                styleDialog.current?.close();
              }}
            >
              <span className="scenery" />
              {["Alpine lake", "Dusk", "Blue coast", "Minimal"][i]}
            </button>
          ))}
        </div>
      </dialog>
      <dialog ref={accountDialog} aria-label="Account menu">
        <div className="row">
          <h2>My account</h2>
          <button
            aria-label="Close account"
            onClick={() => accountDialog.current?.close()}
          >
            <X size={16} />
          </button>
        </div>
        <p>{email}</p>
        <button
          className="choice"
          onClick={() => {
            accountDialog.current?.close();
            void fetchBook();
          }}
        >
          Account pages
          <Cloud size={16} />
        </button>
        <Link href="/dashboard" className="choice">
          My dashboards
          <LayoutDashboard size={16} />
        </Link>
        <button
          className="choice"
          disabled={!!scope && dirty}
          onClick={async () => {
            try {
              await auth.signOut();
              location.replace("/");
            } catch {
              accountDialog.current?.close();
              setInfo("Unable to sign out. Try again.");
            }
          }}
        >
          Sign out
          <LogOut size={16} />
        </button>
        {!!scope && dirty && <p>Save this page before signing out.</p>}
      </dialog>
      <StockFinder
        book={book}
        dialog={search}
        select={select}
        open={openReport}
        watch={watch}
        showWatch={showWatch}
        query={query}
        setQuery={setQuery}
        save={(tracked) => edit((old) => ({ ...old, tracked }))}
      />
      <dialog ref={add} aria-label="Add a block">
        <div className="row">
          <h2>Add a block</h2>
          <button
            aria-label="Close blocks"
            onClick={() => add.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <button
          className="choice"
          disabled={Object.keys(p.texts ?? {}).length >= 30}
          onClick={() => insert(`Text-${crypto.randomUUID()}`)}
        >
          <span className="block-option">
            <Plus size={16} />
            Text section
          </span>
          <small>Repeatable</small>
        </button>
        {blocks.map((k) => (
          <button className="choice" key={k} onClick={() => insert(k)}>
            <span className="block-option">
              {k === "Notes" ? <Pencil size={16} /> : <Plus size={16} />}
              {titles[k]}
            </span>
            {layout.includes(k) ? (
              <Check size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>
        ))}
      </dialog>
      <dialog ref={sync} aria-label="Sync research">
        <div className="row">
          <h2>{conflict ? "Newer revision found" : "Account pages"}</h2>
          <button aria-label="Close sync" onClick={() => sync.current?.close()}>
            <X size={16} />
          </button>
        </div>
        <p>
          {email} · Copy “{p.title}” including notes, Python, results and its
          watchlist entry. Other pages stay on this device.
        </p>
        <button className="choice" disabled={syncing} onClick={copyToRemote}>
          Save this page as a new copy
        </button>
        {remote && remote.revision > 0 && (
          <button
            className="choice"
            disabled={syncing}
            onClick={() => activate(remote)}
          >
            Open saved pages ({remote.book.pages.length})
          </button>
        )}
        <button className="choice" disabled={syncing} onClick={recover}>
          Recover unsynced account draft
        </button>
      </dialog>
    </div>
  );
}
