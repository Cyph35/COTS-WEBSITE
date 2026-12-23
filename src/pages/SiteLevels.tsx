import { areas, getSettings, surveys } from "../store";
import { areaStats } from "../logic/siteStats";
import SiteTable from "../SiteTable";
import { UNITS } from "../logic/levels";

// Site levels (manuscript UC-11), read only. Worked out from the stored surveys each time, so it is always the latest run.
export default function SiteLevels() {
  const set = getSettings(), unit = UNITS[set.unit];
  const stats = areaStats(areas(), surveys(), set);
  const withApproved = stats.filter((s) => s.density !== undefined);
  const enough = withApproved.length >= set.minSites;
  const facts: [string, string][] = [
    ["Threshold set", set.name], ["Level unit", unit.text],
    ["Comparison period", set.period ? `${set.period.from} to ${set.period.to}` : "All approved surveys up to today"],
    ["Sites ranked", enough ? `${withApproved.length} of ${stats.length}` : `0 of ${stats.length} (${withApproved.length} have approved surveys, ${set.minSites} needed)`],
    [enough ? "Ranked sites with no COTS" : "Surveyed sites with no COTS", String(withApproved.filter((s) => s.cots === 0).length)],
  ];
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Site levels</h1>
        <p className="mt-0.5 text-sm text-muted">Screening levels of the threshold set {set.name}, in {unit.text}, from approved tier A surveys only, not corrected for detectability. Outbreak decisions stay with SBPS analysts.</p></div>
      <dl className="card grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
      </dl>
      <section className="card">
        <p className="border-b border-line px-5 py-3 text-sm text-muted">Highest density first. The level is a range: the 95% interval of the count, as {unit.text} (count × {unit.m2.toLocaleString()} m² ÷ surveyed area), each end compared with the limits of the set. A small area gives a wide range; no minimum area is set. Density per hectare is apparent, as the camera sees only part of the COTS, and is shown with the 95% interval of the count. The rank only compares sites with each other: a site can rank first and still have no outbreak.</p>
        <SiteTable stats={stats} unit={set.unit} />
      </section>
    </div>
  );
}
