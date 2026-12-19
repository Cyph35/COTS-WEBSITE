import { Link, useParams } from "react-router-dom";
import { BRAND } from "../branding";
import { surveyReport, toCsv } from "../logic/report";
import { areas, getSettings, surveys } from "../store";
import { useAuth } from "../auth";
import type { Role, Survey } from "../data/seed";

const btn = "h-9 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50";

// Site level and rank pool other people's surveys; a volunteer sees only their own (Table 33).
const POOLED = ["Site level", "Removal priority rank (%)"];
const rowsFor = (s: Survey, role?: Role) => (s.report?.rows ?? surveyReport(s, surveys(), getSettings(), new Date(), areas())).filter(([k]) => role !== "volunteer" || !POOLED.includes(k));

export function downloadCsv(s: Survey, role?: Role) {
  const rows = rowsFor(s, role);
  // BOM so spreadsheet programs read UTF-8 (m²); the link is attached and revoked later for Firefox and Safari.
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `cots-survey-${s.id}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// shortcut: the PDF is the browser's Print > Save as PDF of this page; the backend will render it with ReportLab.
export default function ReportPage() {
  const { id } = useParams();
  const role = useAuth()?.user?.role;
  const s = surveys().find((x) => x.id === id);
  if (!s?.report) return <p>No report has been generated for this survey. <Link className="text-brand underline" to={`/surveys/${id}`}>Back to the survey</Link></p>;
  const rows = rowsFor(s, role);
  return (
    <div className="mx-auto max-w-3xl space-y-4 print:max-w-none">
      <div className="flex flex-wrap gap-2 print:hidden">
        <button className={btn} onClick={() => window.print()}>Print or save as PDF</button>
        <button className={btn} onClick={() => downloadCsv(s, role)}>Download CSV</button>
        <Link className={`${btn} inline-flex items-center`} to={`/surveys/${s.id}`}>Back to the survey</Link>
      </div>
      <article className="card space-y-4 p-6 print:border-0 print:p-0 print:shadow-none">
        <header>
          <p className="text-xs uppercase tracking-wide text-muted">{BRAND.app}</p>
          <h1 className="text-xl font-semibold">COTS survey report: {s.id}</h1>
        </header>
        <table className="w-full text-sm">
          <caption className="sr-only">Survey report fields</caption>
          <tbody className="divide-y divide-line">
            {rows.map(([k, v]) => <tr key={k}><th scope="row" className="py-2 pr-4 text-left font-normal text-muted">{k}</th><td className="py-2 font-medium">{v || "–"}</td></tr>)}
          </tbody>
        </table>
        <p className="text-xs text-muted">Levels are density-based indicators from the threshold set shown. Confirming an outbreak and deciding on a response remain with SBPS analysts. Tier B and C reports are approved but unverified and are never ranked.</p>
      </article>
    </div>
  );
}
