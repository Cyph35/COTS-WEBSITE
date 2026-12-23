import { Link } from "react-router-dom";
import { LevelBadge, TierBadge } from "./levelStyle";
import { perHectare, sig, type Unit } from "./logic/levels";
import type { AreaStat } from "./logic/siteStats";

const fmt = (d?: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "No survey yet");
const th = "px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-3 py-3";

// Apparent density per hectare with the 95% interval of the count (3.5.2).
const ha = (s: AreaStat) => { const [d, lo, hi] = perHectare(s.range!); return `${d.toFixed(1)} (${sig(lo)} to ${sig(hi)})`; };

// Highest density first; the rank and the level are shown side by side and never change each other.
// Density per ha always; COTS per tow (T) too when the set's unit is the tow (AIMS).
export default function SiteTable({ stats, unit }: { stats: AreaStat[]; unit: Unit }) {
  const tow = unit === "tow";
  const COLS: [string, boolean?][] = [["Site"], ["Municipality"], ["COTS / 100 m²", true], ["COTS / ha (95%)", true], ...(tow ? [["COTS per tow (95%)", true]] as [string, boolean][] : []), ["Area", true], ["Level"], ["Rank"], ["Surveyed"]];
  const levelled = stats.filter((s) => s.density !== undefined).sort((a, b) => b.density! - a.density!);
  const unranked = stats.filter((s) => s.density === undefined);
  const site = (s: AreaStat) => <Link className="font-medium text-brand underline-offset-2 hover:underline" to={`/surveys?site=${s.area.id}`}>{s.area.name}</Link>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Site ranking table"><table aria-label="Site ranking" className="w-full text-left text-sm">
      <thead className="border-b border-line bg-slate-50"><tr>{COLS.map(([h, right]) => <th key={h} scope="col" className={`${th} ${right ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">
        {!stats.length && <tr><td colSpan={COLS.length} className={`${td} text-muted`}>No survey areas yet.</td></tr>}
        {levelled.map((s) => (<tr key={s.area.id} className="hover:bg-slate-50">
          <td className={td}>{site(s)}</td><td className={td}>{s.area.municipality}</td>
          <td className={`${td} num whitespace-nowrap text-right`}>{s.density!.toFixed(3)}</td><td className={`${td} num whitespace-nowrap text-right`}>{ha(s)}</td>
          {tow && <td className={`${td} num whitespace-nowrap text-right`}>{`${sig(s.range!.perTow)} (${sig(s.range!.lower)} to ${sig(s.range!.upper)})`}</td>}
          <td className={`${td} num whitespace-nowrap text-right`}>{s.areaM2!.toLocaleString()} m²</td>
          <td className={td}><LevelBadge range={s.range!} />{s.turbid && <div className="mt-0.5 text-xs text-amber-700">Includes a turbid survey: density may read low</div>}
            {s.clarityUnverified && <div className="mt-0.5 text-xs text-muted">Water clarity not verified</div>}</td>
          <td className={td}>{s.rank === null ? "Rank Not Available (Insufficient Sites for Relative Ranking)" : `${levelled.filter((x) => x.place === s.place).length > 1 ? "Tied " : ""}${s.place} of ${levelled.length} sites (percentile ${Math.round(s.rank)})`}</td>
          <td className={td}>{fmt(s.approved.map((o) => o.date).sort().at(-1))}</td></tr>))}
        {unranked.map((s) => (<tr key={s.area.id} className="text-muted hover:bg-slate-50">
          <td className={td}>{site(s)}</td><td className={td}>{s.area.municipality}</td>{COLS.slice(2, tow ? 6 : 5).map(([h]) => <td key={h} className={`${td} text-right`}>–</td>)}
          <td className={td}>{s.pathOnly ? <TierBadge tier="B" /> : s.countsOnly ? <TierBadge tier="C" /> : "No level yet"}</td>
          <td className={td}>Not ranked</td><td className={td}>{fmt(s.lastDate)}</td></tr>))}
      </tbody></table></div>
  );
}
