import { Link, useSearchParams } from "react-router-dom";
import type { SurveyStatus } from "../data/seed";
import { useAuth } from "../auth";
import { LevelBadge, TierBadge } from "../levelStyle";
import { provisionalRange, type LevelKey } from "../logic/levels";
import { density100 } from "../logic/siteStats";
import { areas, getSettings, surveys, loadDemoData } from "../store";
import { Field, inputCls, DemoButton } from "../ui";

export const STATUSES: SurveyStatus[] = ["Created", "Uploaded", "Processing", "Failed", "Pending Review", "Editing", "Approved", "Official", "Rejected"];
const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" });
const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";

// Filters live in the URL so Back and shared links keep them.
// With `mine` it is the volunteer's "My reports": only their own uploads, and only those areas in the filter.
export default function Surveys({ mine = false }: { mine?: boolean }) {
  const me = useAuth()?.user;
  const [q, setQ] = useSearchParams();
  // Unknown URL values fall back to "All", so the dropdowns always match the table.
  const all = surveys().filter((s) => !mine || s.uploadedBy === me?.username);
  const AREAS = areas().filter((a) => !mine || all.some((s) => s.areaId === a.id));
  const set0 = getSettings(), keys = set0.levels.map((l) => l.key);
  const status = STATUSES.find((s) => s === q.get("status")) ?? "", site = AREAS.find((a) => a.id === q.get("site"))?.id ?? "";
  const day = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(q.get(k) ?? "") ? q.get(k)! : "");
  const from = day("from"), to = day("to"), level = keys.find((k) => k === q.get("level")) ?? "";
  // UC-12: the level of a survey is the range from its own count, shown only once approved (Table 31: unreviewed and rejected results are excluded).
  const levelOf = (s: (typeof all)[number]) => (s.status === "Approved" || s.status === "Official" ? provisionalRange(s, set0) : null);
  const hasLevel = (s: (typeof all)[number]) => { const r = levelOf(s), i = keys.indexOf(level as LevelKey); return !!r && keys.indexOf(r.low) <= i && i <= keys.indexOf(r.high); };
  const rows = all.filter((s) => (!status || s.status === status) && (!site || s.areaId === site) && (!from || s.date >= from) && (!to || s.date <= to) && (!level || hasLevel(s)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const set = (k: string, v: string) => { const n = new URLSearchParams(q); if (v) n.set(k, v); else n.delete(k); setQ(n, { replace: true }); };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">{mine ? "My reports" : "Surveys"}</h1>
        <p aria-live="polite" className="mt-0.5 text-sm text-muted">{rows.length} of {all.length} surveys</p></div>
      {!mine && !all.length && <DemoButton onClick={() => { loadDemoData(); location.reload(); }}>Load demo surveys</DemoButton>}

      <div className="flex flex-wrap gap-4">
        <Field label="Status"><select className={`${inputCls} h-9 w-48`} value={status} onChange={(e) => set("status", e.target.value)}>
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Site"><select className={`${inputCls} h-9 w-48`} value={site} onChange={(e) => set("site", e.target.value)}>
          <option value="">All sites</option>{AREAS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="From"><input type="date" className={`${inputCls} h-9 w-40`} value={from} max={to || undefined} onChange={(e) => set("from", e.target.value)} /></Field>
        <Field label="To"><input type="date" className={`${inputCls} h-9 w-40`} value={to} min={from || undefined} onChange={(e) => set("to", e.target.value)} /></Field>
        <Field label="Level"><select className={`${inputCls} h-9 w-48`} value={level} onChange={(e) => set("level", e.target.value)}>
          <option value="">All levels</option>{set0.levels.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}</select></Field>
      </div>

      <section className="card overflow-x-auto">
        <table aria-label="Surveys" className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr>{["Survey", "Date", "Site", "Municipality", "Tier", "COTS", "Area", "COTS per 100 m²", "Level", "Status"].map((h) =>
            <th key={h} scope="col" className={`${th} ${["COTS", "Area", "COTS per 100 m²"].includes(h) ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && <tr><td colSpan={10} className={`${td} text-muted`}>{mine && !all.length ? "You have not sent a report yet." : "No surveys match these filters."}</td></tr>}
            {rows.map((s) => { const a = AREAS.find((x) => x.id === s.areaId), r = levelOf(s);
              return (<tr key={s.id} className="hover:bg-slate-50">
                <td className={td}><Link className="font-medium text-brand underline-offset-2 hover:underline" to={`/surveys/${s.id}`}>{s.id}</Link></td>
                <td className={td}>{fmt(s.date)}</td><td className={`${td} font-medium`}>{a?.name ?? "–"}</td><td className={td}>{a?.municipality ?? "–"}</td>
                <td className={td}><TierBadge tier={s.tier} /></td><td className={`${td} num text-right`}>{s.cots}</td>
                <td className={`${td} num text-right`}>{s.tier === "A" && s.areaM2 ? `${s.areaM2.toLocaleString()} m²` : "–"}</td>
                <td className={`${td} num text-right`}>{s.tier === "A" && s.areaM2 ? density100(s).toFixed(2) : "–"}</td><td className={td}>{r ? <LevelBadge range={r} /> : "–"}</td><td className={td}>{s.status}</td></tr>); })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
