import { useMemo } from "react";
import { AREAS } from "../../data/seed";
import { surveys } from "../../store";
import { areaStats } from "../../logic/siteStats";
import { LEVELS, LEVEL_COLOR, LevelBadge, TierBadge } from "../../levelStyle";
import type { LevelKey } from "../../logic/levels";
import LevelMap from "../../LevelMap";

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10 < 4 ? n % 10 : 0]}`;
const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "No survey yet");
const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";

export default function Overview() {
  const SURVEYS = useMemo(() => surveys(), []);
  const stats = useMemo(() => areaStats(AREAS, SURVEYS), [SURVEYS]);
  const levelled = stats.filter((s) => s.level && s.level !== "too_small").sort((a, b) => (b.density as number) - (a.density as number));
  const unranked = stats.filter((s) => !levelled.includes(s));
  const attention = levelled.filter((s) => s.level === "confirmed" || s.level === "potential");
  const count = (k: LevelKey) => stats.filter((s) => s.level === k).length;
  const pending = SURVEYS.filter((s) => s.status === "Pending Review").length;
  const cots = SURVEYS.filter((s) => s.status !== "Rejected").reduce((n, s) => n + s.cots, 0);
  const recent = [...SURVEYS].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const nameOf = (id: string) => AREAS.find((a) => a.id === id)!.name;
  const kpis = [[stats.length, "Areas monitored"], [SURVEYS.length, "Surveys on record"], [cots, "COTS counted"], [pending, "Waiting for review"]];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Overview</h1>
        <p className="mt-0.5 text-sm text-muted">Levels and ranking use Official, tape-calibrated surveys only.</p></div>

      <section aria-label="Summary" className="card grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {kpis.map(([v, l]) => (<div key={l as string} className="px-5 py-4"><div className="num text-2xl font-semibold">{v}</div><div className="mt-0.5 text-sm text-muted">{l}</div></div>))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card flex flex-col overflow-hidden lg:col-span-2">
          <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Survey areas</h2></div>
          <LevelMap stats={stats} />
          <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-2.5 text-xs text-muted">
            {(["confirmed", "potential", "non", "none"] as LevelKey[]).map((k) => (<li key={k} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR[k] }} />{LEVELS[k].label}</li>))}
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR.none_data }} />No official level yet</li>
          </ul>
        </section>
        <div className="space-y-6">
          <section className="card">
            <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Areas by level</h2></div>
            <ul className="divide-y divide-line">
              {(["confirmed", "potential", "non", "none"] as LevelKey[]).map((k) => (
                <li key={k} className="flex items-center justify-between px-5 py-2.5"><LevelBadge level={k} /><span className="num font-semibold">{count(k)}</span></li>))}
            </ul>
          </section>
          <section className="card">
            <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Needs attention</h2></div>
            <ul className="divide-y divide-line">
              {attention.length === 0 && <li className="px-5 py-3 text-sm text-muted">No area is at outbreak level.</li>}
              {attention.map((s) => (<li key={s.area.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{s.area.name}</span><span className="num text-sm">{(s.density as number).toFixed(2)} / 100 m²</span></div>
                <div className="mt-0.5 flex items-center justify-between text-sm text-muted"><LevelBadge level={s.level!} /><span>{s.area.municipality}</span></div>
              </li>))}
            </ul>
          </section>
        </div>
      </div>

      <section className="card">
        <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Site ranking</h2>
          <p className="text-sm text-muted">Highest density first. Percentile needs 5 or more ranked sites.</p></div>
        <div className="overflow-x-auto"><table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr><th className={th}>Site</th><th className={th}>Municipality</th><th className={`${th} text-right`}>COTS / 100 m²</th><th className={`${th} text-right`}>Area</th><th className={th}>Level</th><th className={th}>Percentile</th><th className={th}>Surveyed</th></tr></thead>
          <tbody className="divide-y divide-line">
            {levelled.map((s) => (<tr key={s.area.id} className="hover:bg-slate-50">
              <td className={`${td} font-medium`}>{s.area.name}</td><td className={td}>{s.area.municipality}</td><td className={`${td} num text-right`}>{(s.density as number).toFixed(2)}</td>
              <td className={`${td} num text-right`}>{s.official?.areaM2?.toLocaleString()} m²</td><td className={td}><LevelBadge level={s.level!} /></td>
              <td className={td}>{s.rank === null ? "Not available" : ord(s.rank)}</td><td className={td}>{fmt(s.official?.date)}</td></tr>))}
            {unranked.map((s) => (<tr key={s.area.id} className="text-muted hover:bg-slate-50">
              <td className={`${td} font-medium text-ink`}>{s.area.name}</td><td className={td}>{s.area.municipality}</td><td className={`${td} text-right`}>–</td><td className={`${td} num text-right`}>{s.official?.areaM2?.toLocaleString() ?? "–"} m²</td>
              <td className={td}>{s.level === "too_small" ? <LevelBadge level="too_small" /> : s.estimate ? <TierBadge tier="B" /> : s.countsOnly ? <TierBadge tier="C" /> : "No official level"}</td>
              <td className={td}>Not ranked</td><td className={td}>{fmt(s.lastDate)}</td></tr>))}
          </tbody></table></div>
      </section>

      <section className="card">
        <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Latest surveys</h2></div>
        <ul className="divide-y divide-line">
          {recent.map((s) => (<li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
            <span className="w-28 text-muted">{fmt(s.date)}</span><span className="min-w-32 flex-1 font-medium">{nameOf(s.areaId)}</span>
            <TierBadge tier={s.tier} /><span className="num w-20 text-right">{s.cots} COTS</span><span className="w-28 text-right text-muted">{s.status}</span></li>))}
        </ul>
      </section>
    </div>
  );
}
