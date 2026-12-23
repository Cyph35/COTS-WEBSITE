import { useMemo } from "react";
import { areas, getSettings, loadDemoData, surveys } from "../../store";
import { DemoButton } from "../../ui";
import { areaStats } from "../../logic/siteStats";
import { LEVELS, LEVEL_COLOR, LevelBadge, TierBadge } from "../../levelStyle";
import type { LevelKey } from "../../logic/levels";
import LevelMap from "../../LevelMap";
import SiteTable from "../../SiteTable";

const fmt = (d?: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" }) : "No survey yet");
const SHOWN: LevelKey[] = ["severe", "established", "potential", "no", "none"];

export default function Overview() {
  const SURVEYS = useMemo(() => surveys(), []);
  const set = useMemo(() => getSettings(), []);
  const AREAS = useMemo(areas, []);
  const stats = useMemo(() => areaStats(AREAS, SURVEYS, set), [AREAS, SURVEYS, set]);
  const levelled = stats.filter((s) => s.density !== undefined).sort((a, b) => b.density! - a.density!);
  const attention = levelled.filter((s) => s.level === "severe" || s.level === "established");
  const count = (k: LevelKey) => stats.filter((s) => s.level === k).length;
  const pending = SURVEYS.filter((s) => s.status === "Pending Review").length;
  const cots = SURVEYS.filter((s) => s.status !== "Rejected").reduce((n, s) => n + s.cots, 0);
  const recent = [...SURVEYS].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const nameOf = (id: string) => AREAS.find((a) => a.id === id)?.name ?? id;
  const kpis = [[stats.length, "Areas monitored"], [SURVEYS.length, "Surveys on record"], [cots, "COTS counted"], [pending, "Waiting for review"]];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Overview</h1>
        <p className="mt-0.5 text-sm text-muted">AIMS-referenced screening levels (threshold set: {set.name}) from Official (approved) tier A surveys only. Not corrected for detectability; outbreak decisions stay with SBPS analysts.</p></div>
      {!SURVEYS.length && <div className="card flex flex-wrap items-center justify-between gap-3 p-5"><p className="text-sm text-muted">No surveys yet. Load the demo areas, presets and surveys to show the dashboard.</p>
        <DemoButton onClick={() => { loadDemoData(); location.reload(); }}>Load demo data</DemoButton></div>}

      <section aria-label="Summary" className="card grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {kpis.map(([v, l]) => (<div key={l as string} className="px-5 py-4"><div className="num text-2xl font-semibold">{v}</div><div className="mt-0.5 text-sm text-muted">{l}</div></div>))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card flex flex-col overflow-hidden lg:col-span-2">
          <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Survey areas</h2></div>
          <LevelMap stats={stats} />
          <ul className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-2.5 text-xs text-muted">
            {[...SHOWN, "density_only" as const].map((k) => (<li key={k} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR[k] }} />{LEVELS[k].label}</li>))}
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR.none_data }} />No official level yet</li>
          </ul>
        </section>
        <div className="space-y-6">
          <section className="card">
            <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Areas by level</h2></div>
            <ul className="divide-y divide-line">
              {SHOWN.map((k) => (
                <li key={k} className="flex items-center justify-between px-5 py-2.5"><LevelBadge level={k} /><span className="num font-semibold">{count(k)}</span></li>))}
            </ul>
          </section>
          <section className="card">
            <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Needs attention</h2></div>
            <ul className="divide-y divide-line">
              {attention.length === 0 && <li className="px-5 py-3 text-sm text-muted">No area is at Established or Severe Outbreak.</li>}
              {attention.map((s) => (<li key={s.area.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{s.area.name}</span><span className="num text-sm">{s.T!.toFixed(2)} per tow</span></div>
                <div className="mt-0.5 flex items-center justify-between text-sm text-muted"><LevelBadge level={s.level!} /><span>{s.area.municipality}</span></div>
              </li>))}
            </ul>
          </section>
        </div>
      </div>

      <section className="card">
        <div className="border-b border-line px-5 py-3"><h2 className="font-semibold">Site ranking</h2>
          <p className="text-sm text-muted">Removal priority rank, highest density first, as place and percentile: P = (B + 0.5E) ÷ n × 100, shown with {set.minSites} or more ranked sites. A level needs {set.minAreaM2.toLocaleString()} m² of complete tow segments.</p></div>
        <SiteTable stats={stats} />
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
