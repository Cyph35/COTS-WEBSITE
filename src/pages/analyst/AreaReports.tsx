import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../auth";
import { BRAND } from "../../branding";
import LevelMap from "../../LevelMap";
import { areaReportRows, type AreaReport } from "../../logic/areaReport";
import { csvTable } from "../../logic/report";
import type { LevelRange } from "../../logic/levels";
import { areaStats } from "../../logic/siteStats";
import { areaReports, areas, generateAreaReport, getSettings, surveys, users } from "../../store";
import { Field, inputCls, DemoButton } from "../../ui";

const btn = "h-9 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50";
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function downloadAreaCsv(r: AreaReport) {
  // BOM so spreadsheet programs read UTF-8 (m²); the link is attached and revoked later for Firefox and Safari.
  const url = URL.createObjectURL(new Blob(["\uFEFF", csvTable(areaReportRows(r))], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `cots-area-${r.areaId}-${r.from}-${r.to}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Reports for PAMO, analysts and administrators: all may view them (Table 33); only an analyst generates and exports area reports (UC-22).
export default function AreaReports() {
  const nav = useNavigate();
  const now = new Date();
  const [f, setF] = useState({ areaId: "", from: `${now.getFullYear()}-01-01`, to: day(now) });
  const [error, setError] = useState("");
  const analyst = useAuth().user?.role === "analyst";
  const list = areaReports();
  const areaList = areas();
  const done = surveys().filter((s) => s.report).sort((a, b) => b.report!.at.localeCompare(a.report!.at));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.areaId) { setError("Choose an area."); return; }
    try { const r = generateAreaReport(f.areaId, f.from, f.to); nav(`/reports/${r.id}`); }
    catch (x) { setError((x as Error).message); }
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  // Picks the area with the most approved surveys, so the demo report has evidence to show.
  const demo = () => {
    const ok = surveys().filter((s) => s.status === "Approved" || s.status === "Official");
    const best = areaList.map((a) => a.id).sort((a, b) => ok.filter((s) => s.areaId === b).length - ok.filter((s) => s.areaId === a).length)[0];
    if (!best) { setError("No approved surveys to report on. Restore the demo data first."); return; }
    const from = ok.filter((s) => s.areaId === best).map((s) => s.date).sort()[0];
    try { nav(`/reports/${generateAreaReport(best, from, day(now)).id}`); } catch (e) { setError((e as Error).message); }
  };
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-xl font-semibold">Reports</h1>
        <p className="mt-0.5 text-sm text-muted">An area report covers one survey area and period, from approved surveys. A survey report covers one survey. Tier B and C are marked unverified. The format is the team's own proposal.</p></div>
      {analyst && <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-3" noValidate>
        <Field label="Area"><select className={`${inputCls} h-9`} value={f.areaId} onChange={set("areaId")}>
          <option value="">Choose an area</option>{areaList.map((a) => <option key={a.id} value={a.id}>{a.name}, {a.municipality}</option>)}</select></Field>
        <Field label="From"><input type="date" className={`${inputCls} h-9`} value={f.from} onChange={set("from")} /></Field>
        <Field label="To"><input type="date" className={`${inputCls} h-9`} value={f.to} onChange={set("to")} /></Field>
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-3">{error}</p>}
        <div className="flex flex-wrap gap-3 sm:col-span-3"><button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white">Generate area report</button>
          <DemoButton onClick={demo}>Generate demo area report</DemoButton></div>
      </form>}
      <section aria-labelledby="past-h" className="space-y-2">
        <h2 id="past-h" className="font-semibold">Area reports</h2>
        {list.length ? <ul className="card divide-y divide-line">{list.map((r) => (
          <li key={r.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm">
            <Link className="font-medium text-brand underline" to={`/reports/${r.id}`}>{r.header[0][1]}, {r.from} to {r.to}</Link>
            <span className="text-muted">{r.evidence.length - 1} surveys · by {r.by} · {new Date(r.at).toLocaleString()}</span></li>))}</ul>
          : <p className="text-sm text-muted">No area reports yet.</p>}
      </section>
      <section aria-labelledby="survey-h" className="space-y-2">
        <h2 id="survey-h" className="font-semibold">Survey reports</h2>
        {done.length ? <ul className="card divide-y divide-line">{done.map((s) => (
          <li key={s.id} className="flex flex-wrap justify-between gap-2 px-5 py-3 text-sm">
            <Link className="font-medium text-brand underline" to={`/surveys/${s.id}/report`}>{s.id}, {areaList.find((a) => a.id === s.areaId)?.name ?? s.areaId}, {s.date}</Link>
            <span className="text-muted">Tier {s.tier} · {s.status} · by {s.report!.by} · {new Date(s.report!.at).toLocaleString()}</span></li>))}</ul>
          : <p className="text-sm text-muted">No survey reports yet. An analyst generates one from an approved survey.</p>}
      </section>
    </div>
  );
}

const Pairs = ({ rows, label }: { rows: [string, string][]; label: string }) => (
  <table className="w-full text-sm" aria-label={label}><tbody className="divide-y divide-line">
    {rows.map(([k, v]) => <tr key={k}><th scope="row" className="py-1.5 pr-4 text-left font-normal text-muted">{k}</th><td className="py-1.5 font-medium">{v || "–"}</td></tr>)}
  </tbody></table>
);

// shortcut: the PDF is the browser's Print > Save as PDF of this page; the backend will render it with ReportLab.
export function AreaReportView() {
  const { rid } = useParams();
  const analyst = useAuth().user?.role === "analyst";
  const r = useMemo(() => areaReports().find((x) => x.id === rid), [rid]);
  // Drawn from the snapshot, never from today's surveys or settings.
  // An older snapshot holds one level (or Density Only, which now has no colour); it is drawn as a range with both ends equal.
  const map = useMemo(() => {
    if (!r) return [];
    const { range, density, level } = r.site;
    const old = level && level !== "density_only" ? { low: level, high: level } as LevelRange : undefined;
    return areaStats(areas().filter((a) => a.id === r.areaId), [], getSettings()).map((x) => ({ ...x, density, range: range ?? old }));
  }, [r]);
  if (!r) return <p>Area report not found. <Link className="text-brand underline" to="/reports">Back to reports</Link></p>;
  const preparer = users().find((u) => u.username === r.by)?.name ?? r.by;
  return (
    <div className="mx-auto max-w-4xl space-y-4 print:max-w-none">
      <div className="flex flex-wrap gap-2 print:hidden">
        {analyst && <><button className={btn} onClick={() => window.print()}>Print or save as PDF</button>
          <button className={btn} onClick={() => downloadAreaCsv(r)}>Download CSV</button></>}
        <Link className={`${btn} inline-flex items-center`} to="/reports">Back to reports</Link>
      </div>
      <article className="card space-y-5 p-6 print:border-0 print:p-0 print:shadow-none">
        <header><p className="text-xs uppercase tracking-wide text-muted">{BRAND.app}</p>
          <h1 className="text-xl font-semibold">Area report: {r.header[0][1]}</h1></header>
        <Pairs rows={r.header.slice(1)} label="Report details" />
        <div className="overflow-hidden rounded-md border border-line print:[&_.leaflet-control-zoom]:hidden print:[print-color-adjust:exact]"><LevelMap stats={map} /></div>
        <section className="space-y-1"><h2 className="font-semibold">Result</h2><Pairs rows={r.result} label="Result" />
          <p className="text-xs text-muted">From approved tier A surveys only, as a range from the 95% interval of the count. The evidence and roll-ups also list unverified tier B and C reports.</p></section>
        <section className="space-y-1"><h2 className="font-semibold">Evidence</h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Evidence table"><table className="w-full text-sm">
            <caption className="sr-only">Surveys in this report</caption>
            <thead><tr>{r.evidence[0].map((h) => <th key={h} scope="col" className="whitespace-nowrap py-1.5 pr-3 text-left text-xs font-medium text-muted">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{r.evidence.slice(1).map((row) => <tr key={row[0]}>{row.map((c, i) => <td key={i} className="whitespace-nowrap py-1.5 pr-3">{c || "–"}</td>)}</tr>)}</tbody>
          </table></div></section>
        <section className="space-y-1"><h2 className="font-semibold">Roll-ups</h2><Pairs rows={r.rollups} label="Roll-ups" /></section>
        <section className="space-y-3"><h2 className="font-semibold">Sign-off</h2>
          <p className="text-sm">Prepared by {preparer} ({r.by}), SBPS analyst, on {new Date(r.at).toLocaleDateString()}.</p>
          <div className="grid gap-6 pt-4 text-sm sm:grid-cols-2"><p className="border-t border-slate-400 pt-1">Reviewed by (name and signature)</p><p className="border-t border-slate-400 pt-1">Date</p></div></section>
        <p className="text-xs text-muted">Levels are density-based indicators from the threshold set shown, for the period shown. Confirming an outbreak and deciding on a response remain with SBPS analysts. Tier B and C reports are approved but unverified and are never ranked.</p>
      </article>
    </div>
  );
}
