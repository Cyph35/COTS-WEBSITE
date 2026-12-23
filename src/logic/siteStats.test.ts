import { AREAS, SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024, attentionKeys, DUMAS_2020, inUnit, sig, type ThresholdSet } from "./levels";
import { areaStats } from "./siteStats";
import { rangeLabel } from "../levelStyle";

const stats = areaStats(AREAS, SURVEYS);
const by = (id: string) => stats.find((r) => r.area.id === id)!;

test("demo sites, AIMS (2024a) (default): distinct level ranges per tow from the pooled count and whole area of approved tier A surveys", () => {
  expect(AREAS.map((a) => { const r = by(a.id).range!, [, lo, hi] = inUnit(r); return `${rangeLabel(r)} (${sig(lo)} to ${sig(hi)} per tow)`; })).toEqual([
    "Severe Outbreak (22.0 to 27.2 per tow)", // a1: 350 COTS in 28,600 m², 24.5 per tow
    "Established Outbreak to Severe Outbreak (0.41 to 1.40 per tow)", // a2: 12 in 30,000 m², 0.80 per tow
    "No Outbreak to Established Outbreak (0.044 to 0.41 per tow)", // a3: 4 in 50,000 m², 0.16 per tow
    "No Outbreak (0.00042 to 0.093 per tow)", // a4: 1 in 120,000 m², 0.017 per tow
    "No COTS Observed to Potential Outbreak (0 to 0.18 per tow)", // a5: 0 in 40,000 m²
    "No Outbreak to Severe Outbreak (0.075 to 2.22 per tow)", // a6: 2 in 6,500 m², a small area gives a wide range
  ]);
  expect(new Set(stats.map((x) => rangeLabel(x.range!))).size).toBe(6);
  // Needs attention (upper end Established or Severe) is not every site.
  expect(stats.filter((x) => attentionKeys(AIMS_2024).includes(x.range!.high)).map((x) => x.area.id)).toEqual(["a1", "a2", "a3", "a6"]);
  expect(by("a1").range!.unit).toBe("tow");
});
test("demo sites, Dumas et al. (2020): level ranges per ha", () => {
  const dumas = areaStats(AREAS, SURVEYS, DUMAS_2020);
  expect(dumas.map((x) => rangeLabel(x.range!))).toEqual([
    "Confirmed outbreak", // a1: 122 per ha (110 to 136)
    "Non-outbreak", // a2: 4.00 per ha (2.07 to 6.99)
    "Non-outbreak", // a3: 0.80 per ha (0.22 to 2.05)
    "Non-outbreak", // a4: 0.083 per ha (0.0021 to 0.46)
    "No COTS Observed to Non-outbreak", // a5: 0 per ha (0 to 0.92)
    "Non-outbreak", // a6: 3.08 per ha (0.37 to 11.1)
  ]);
  expect(dumas[0].range!.unit).toBe("ha");
  expect(by("a1")).toMatchObject({ cots: 350, areaM2: 28600, range: { N: 350, areaM2: 28600 } }); // two surveys pooled; every COTS counts
  expect(by("a1").range!.perTow).toBeCloseTo(24.4755, 3);
  expect(by("a4").approved.map((s) => s.id)).toEqual(["sv07"]); // pending sv08 is ignored
});
test("D2: an Approved tier A survey counts before it is Official; Pending and Rejected do not", () => {
  const mk = (status: Survey["status"]): Survey => ({ ...SURVEYS.find((s) => s.id === "sv08")!, id: `x-${status}`, status });
  const a4 = (extra: Survey[]) => areaStats(AREAS, [...SURVEYS, ...extra], AIMS_2024, new Date(2026, 11, 18)).find((x) => x.area.id === "a4")!;
  expect(a4([mk("Approved")]).approved.map((s) => s.id)).toEqual(["sv07", "x-Approved"]);
  expect(a4([mk("Approved")]).range).toMatchObject({ N: 10, areaM2: 146000 });
  expect(rangeLabel(a4([mk("Approved")]).range!)).toBe("No Outbreak to Established Outbreak"); // approving sv08 widens a4
  expect(a4([mk("Rejected"), mk("Editing")]).approved.map((s) => s.id)).toEqual(["sv07"]);
});
test("tier B and C never give a level, density or rank", () => {
  const only = areaStats(AREAS, SURVEYS.filter((s) => s.tier !== "A"));
  expect(only.every((r) => r.range === undefined && r.density === undefined && r.rank === null)).toBe(true);
  expect(by("a2").pathOnly?.tier).toBe("B");
  expect(by("a3").countsOnly?.tier).toBe("C");
});
test("all six sites with approved tier A surveys are ranked by pooled density", () => {
  expect(stats.every((r) => r.rank !== null)).toBe(true);
  expect(by("a1").rank).toBeCloseTo(91.67, 1);
  expect(by("a5").rank).toBeCloseTo(8.33, 1);
});
test("comparison period keeps only surveys from its first to its last day; none means up to today", () => {
  const mk = (id: string, date: string): Survey => ({ ...SURVEYS[0], id, date });
  const extra = [mk("old", "2020-01-01"), mk("edge", "2026-01-01"), mk("future", "2026-12-19")];
  const ids = (period: ThresholdSet["period"]) => areaStats(AREAS, [...SURVEYS, ...extra], { ...AIMS_2024, period }, new Date(2026, 11, 18, 3))
    .find((x) => x.area.id === "a1")!.approved.map((s) => s.id).sort();
  expect(ids({ from: "2026-01-01", to: "2026-10-31" })).toEqual(["edge", "sv02"]);
  expect(ids(null)).toEqual(["edge", "old", "sv01", "sv02"]);
});
