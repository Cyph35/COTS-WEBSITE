import { Link, useParams } from "react-router-dom";
import { BRAND } from "../branding";
import { surveyReport, toCsv } from "../logic/report";
import { areas, getSettings, surveys } from "../store";
import { useAuth } from "../auth";
import type { Role, Survey } from "../data/seed";

const btn = "h-9 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50";

// Site rows (level range, pooled count, per tow, per ha) and rank pool other people's surveys; a volunteer sees only their own (Table 33).
const pooled = (k: string) => k.startsWith("Site ") || k === "Removal priority rank (%)";
const rowsFor = (s: Survey, role?: Role) => (s.report?.rows ?? surveyReport(s, surveys(), getSettings(), new Date(), areas())).filter(([k]) => role !== "volunteer" || !pooled(k));

export function downloadCsv(s: Survey, role?: Role) {
  const rows = rowsFor(s, role);
  // BOM so spreadsheet programs read UTF-8 (m²); the link is attached and revoked later for Firefox and Safari.
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `cots-survey-${s.id}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Report layout (team format): summary line, then three captioned tables. Values come from the saved rows, so the page,
// the CSV and the snapshot never disagree; this only formats them.
const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
// shortcut: times shown in Philippine time, since every office using the app is in the Philippines; upgrade if that changes.
const stamp = (iso: string) => `${new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Manila", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).replace(" at ", ", ").replace(/am|pm/, (m) => m.toUpperCase())} (PHT)`;
const num = (v?: string) => (v ? Number(v).toLocaleString("en-US") : "");

function Table({ n, title, head, rows }: { n: number; title: string; head: [string, string]; rows: [string, string, boolean?][] }) {
  return (
    <table className="w-full border border-line text-sm [break-inside:avoid]">
      <caption className="mb-4 text-left text-base"><b>Table {n}.</b> {title}</caption>
      <thead className="bg-slate-50 text-left text-muted"><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-line px-4 py-2.5 font-normal">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{rows.map(([k, v, bold]) => (
        <tr key={k} className={bold ? "font-semibold" : "font-normal"}><th scope="row" className="w-2/5 border-r border-line px-4 py-2.5 text-left [font-weight:inherit]">{k}</th><td className="px-4 py-2.5">{v || "Not recorded"}</td></tr>))}</tbody>
    </table>
  );
}

// shortcut: the PDF is the browser's Print > Save as PDF of this page; the backend will render it with ReportLab.
export default function ReportPage() {
  const { id } = useParams();
  const role = useAuth()?.user?.role;
  const s = surveys().find((x) => x.id === id);
  if (!s?.report) return <p>No report has been generated for this survey. <Link className="text-brand underline" to={`/surveys/${id}`}>Back to the survey</Link></p>;
  const rows = rowsFor(s, role);
  const r = Object.fromEntries(rows) as Record<string, string | undefined>;
  const cots = Number(r["COTS counted"] ?? s.cots), m2 = Number(r["Surveyed area (m²)"]) || 0;
  const d = m2 ? (cots / m2) * 100 : undefined;
  const level = r["Site level"]; // a range, or one level in reports saved before the revised method
  const perMin = r["COTS per minute of footage"];
  const [genAt, genBy] = (r["Report generated"] ?? "").split(" by ");
  const has = (k: string) => k in r; // a volunteer's copy leaves out the pooled site level and rank
  const perHa = r["Level unit"] === "COTS per ha"; // reports saved before the sets had units are AIMS, per tow
  const h2 = "font-serif text-2xl";
  return (
    <div className="mx-auto max-w-3xl space-y-4 print:max-w-none">
      <div className="flex flex-wrap gap-2 print:hidden">
        <button className={btn} onClick={() => window.print()}>Print or save as PDF</button>
        <button className={btn} onClick={() => downloadCsv(s, role)}>Download CSV</button>
        <Link className={`${btn} inline-flex items-center`} to={`/surveys/${s.id}`}>Back to the survey</Link>
      </div>
      <article className="card space-y-8 p-8 print:border-0 print:p-0 print:shadow-none">
        <header className="space-y-3">
          <h1 className="font-serif text-3xl leading-tight sm:text-4xl">Crown-of-Thorns Starfish (COTS) Survey Report</h1>
          <p className="text-sm"><b>{BRAND.app}</b> · Report no. {s.id} · Survey date: {day(r["Date"] ?? s.date)} · Demo data</p>
          <p>{r["Area"]} {level ? <>has an estimated level of <b>{level}</b>: </> : "· "}{cots} COTS {cots === 1 ? "was" : "were"} counted
            {d !== undefined ? <> across {num(String(m2))} m², a density of {d.toFixed(3)} per 100 m².</> : <>{perMin ? `, ${perMin} per minute of footage` : ""}. Tier {r["Tier"]}: {r["Verification"]?.toLowerCase()}; no density or level.</>}</p>
        </header>
        <section className="space-y-4"><h2 className={h2}>1. Key findings</h2>
          <Table n={1} title="Survey result and site rating" head={["Indicator", "Result"]} rows={[
            ["Area", r["Area"] ?? ""], ["COTS counted", String(cots)],
            ["COTS density", d !== undefined ? `${d.toFixed(3)} per 100 m² (${(d * 100).toFixed(2)} per hectare)` : ""],
            ...(has("Site level") ? [["Site level", level ?? "", true] as [string, string, boolean]] : []),
            ...(r["Site apparent density (COTS per ha)"] ? [["Site apparent density per hectare", r["Site apparent density (COTS per ha)"] ?? ""] as [string, string]] : []),
            ...(perMin ? [["COTS per minute of footage", perMin] as [string, string]] : []),
          ]} /></section>
        <section className="space-y-4"><h2 className={h2}>2. Supporting survey data</h2>
          <Table n={2} title="Measurements and basis of the rating" head={["Measure", "Value"]} rows={[
            ["Survey date", day(r["Date"] ?? s.date)], ["Survey tier", r["Tier"] ?? ""], ["How filmed", r["How filmed"] ?? ""],
            ...(r["Depth (m)"] ? [["Depth", `${r["Depth (m)"]} m`] as [string, string]] : []),
            ["Surveyed area", m2 ? `${num(String(m2))} m²` : ""], ["Path length", r["Path length (m)"] ? `${num(r["Path length (m)"])} m${r["Path length source"] ? `, from ${r["Path length source"].toLowerCase()}` : ""}` : ""],
            ...(r["Mean speed along the path"] ? [["Mean speed along the path", r["Mean speed along the path"]] as [string, string]] : []),
            // Reports saved before the revised method used the mean per complete tow segment.
            ...(r["This survey: COTS per tow segment (T)"] ? [["COTS per tow segment (T)", r["This survey: COTS per tow segment (T)"]] as [string, string]]
              : has("This survey: COTS per tow (T)") ? [["COTS per tow, this survey (T)", r["This survey: COTS per tow (T)"] ?? ""] as [string, string]] : []),
            // The pooled count and area are the evidence for the site level in every threshold set, not only per-tow ones.
            ...(r["Site COTS and surveyed area, pooled"] ? [["Site COTS and surveyed area", r["Site COTS and surveyed area, pooled"]] as [string, string]] : []),
            ...(r["Site COTS per tow (T)"] ? [["Site COTS per tow (T)", r["Site COTS per tow (T)"]] as [string, string]] : []),
            ...(has("Removal priority rank (%)") ? [["Removal priority rank", r["Removal priority rank (%)"] ? `${r["Removal priority rank (%)"]}%` : ""] as [string, string]] : []),
            ["Threshold set", (r["Threshold set"] ?? "").replace(": system default threshold set", ", system default")],
            ...(["Level unit", "Level limits"] as const).filter((k) => r[k]).map((k) => [k, r[k]!] as [string, string]),
          ]} /></section>
        <section className="space-y-4"><h2 className={h2}>3. Report record</h2>
          <Table n={3} title="Administrative and verification details" head={["Detail", "Entry"]} rows={[
            ["Survey ID", s.id], ["Status", r["Status"] ?? ""], ["Verification", r["Verification"] ?? ""], ["Recorded by", r["Recorded by"] ?? ""],
            ["Approved by", r["Approved by"] ?? ""], ["Approved at", r["Approved at"] ? stamp(r["Approved at"]) : ""],
            ["Flags", r["Flags"] || "None"], ["Remarks", r["Remarks"] || "None"], ["Report generated", genAt ? `${stamp(genAt)}, by ${genBy}` : ""],
          ]} />
          <p><b>Note.</b> {perHa
            ? "The site level is a screening range from the threshold set in Table 2: the 95% interval of the pooled count of approved tier A surveys, as COTS per hectare (count × 10,000 m² ÷ area)."
            : `The site level is ${r["Level unit"] ? "a" : "an AIMS-referenced"} screening range from the threshold set in Table 2: the 95% interval of the pooled count of approved tier A surveys, as COTS per tow (count × 2,000 m² ÷ area).`} Densities are apparent, not corrected for detectability.{r["How filmed"] && r["How filmed"] !== "Boat tow" && level ? " The level limits were set for manta tows, so a level from a dive or snorkel survey may read higher." : ""} Confirming an outbreak and deciding on a response remain with SBPS analysts. Tier B and C reports are approved but unverified, and are never ranked.</p>
        </section>
      </article>
    </div>
  );
}
