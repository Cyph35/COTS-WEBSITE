import { areas, getSettings, surveys } from "../store";
import { areaStats } from "../logic/siteStats";
import SiteTable from "../SiteTable";

// Site levels (manuscript UC-11), read only. Worked out from the stored surveys each time, so it is always the latest run.
export default function SiteLevels() {
  const set = getSettings();
  const stats = areaStats(areas(), surveys(), set);
  const withOfficial = stats.filter((s) => s.density !== undefined);
  const enough = withOfficial.length >= set.minSites;
  const facts: [string, string][] = [
    ["Threshold set", set.name],
    ["Comparison period", set.period ? `${set.period.from} to ${set.period.to}` : "All Official surveys up to today"],
    ["Sites ranked", enough ? `${withOfficial.length} of ${stats.length}` : `0 of ${stats.length} (${withOfficial.length} have Official surveys, ${set.minSites} needed)`],
    [enough ? "Ranked sites with no COTS" : "Surveyed sites with no COTS", String(withOfficial.filter((s) => s.cots === 0).length)],
  ];
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Site levels</h1>
        <p className="mt-0.5 text-sm text-muted">AIMS-referenced screening levels from Official tier A surveys only, not corrected for detectability. Outbreak decisions stay with SBPS analysts.</p></div>
      <dl className="card grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
      </dl>
      <section className="card">
        <p className="border-b border-line px-5 py-3 text-sm text-muted">Highest density first. The level compares COTS per tow with fixed limits and needs {set.minAreaM2.toLocaleString()} m² of complete tow segments. The rank only compares sites with each other: a site can rank first and still have no outbreak.</p>
        <SiteTable stats={stats} />
      </section>
    </div>
  );
}
