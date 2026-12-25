import { useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { flushSync } from "react-dom";
import { X } from "lucide-react";
import { dollars, type Page } from "@/lib/research";
import { researchReport } from "@/lib/researchReport";

export default function ResearchExport({
  page,
  dialog,
  onExport,
}: {
  page: Page;
  dialog: RefObject<HTMLDialogElement | null>;
  onExport: () => void;
}) {
  const [printing, setPrinting] = useState(false);
  function save(ext: "md" | "csv" | "json") {
    const report = researchReport(page);
    const data =
      ext === "md"
        ? report.markdown
        : ext === "csv"
          ? report.csv
          : JSON.stringify(page, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([data], {
        type: {
          md: "text/markdown",
          csv: "text/csv",
          json: "application/json",
        }[ext],
      }),
    );
    a.download = page.report.ticker + "-research." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    dialog.current?.close();
    onExport();
  }
  return (
    <>
      <dialog ref={dialog} aria-label="Export research">
        <div className="row">
          <h2>Export research</h2>
          <button
            aria-label="Close export"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          Reports include the filing, both scenarios, visible notes and text
          sections, plus valuation when added. Review private notes before
          sharing.
        </p>
        <button
          className="choice"
          onClick={() => {
            dialog.current?.close();
            flushSync(() => setPrinting(true));
            window.print();
            setPrinting(false);
            onExport();
          }}
        >
          Print report / Save as PDF
        </button>
        <button className="choice" onClick={() => save("md")}>
          Markdown report
        </button>
        <button className="choice" onClick={() => save("csv")}>
          CSV · Financial data
        </button>
        <button className="choice" onClick={() => save("json")}>
          JSON · Full page including code
        </button>
      </dialog>
      {printing && createPortal(<PrintReport page={page} />, document.body)}
    </>
  );
}

function PrintReport({ page }: { page: Page }) {
  const report = researchReport(page);
  return (
    <article id="research-print">
      <header>FINDASH &nbsp; / &nbsp; STOCK RESEARCH</header>
      <h1>{page.title}</h1>
      <b>{report.source}</b>
      <table>
        <thead>
          <tr>
            <th>Sales · USD</th>
            {Array.from({ length: 8 }, (_, i) => (
              <th key={i}>{page.report.year - 2 + i}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.cases.map((c) => (
            <tr key={c.name}>
              <th>{c.name}</th>
              {[...report.history, ...c.rows].map((row, i) => (
                <td key={i}>{dollars(Number(row[2]))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Scenarios · Five years after FY {page.report.year}</h2>
      {report.summary.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p>{report.method}</p>
      {report.notes.map((n, i) => (
        <section key={i}>
          <h2>{n.title}</h2>
          <p>{n.body}</p>
        </section>
      ))}
      <footer>
        Source · <a href={page.report.source}>{page.report.source}</a>
        <br />
        Educational model. Forecasts are assumptions.
      </footer>
    </article>
  );
}
