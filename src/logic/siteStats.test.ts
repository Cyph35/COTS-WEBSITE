import { AREAS, SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024, inUnit, sig, type ThresholdSet } from "./levels";
import { areaStats } from "./siteStats";
import { rangeLabel } from "../levelStyle";

const stats = areaStats(AREAS, SURVEYS);
const by = (id: string) => stats.find((r) => r.area.id === id)!;

test("demo sites, Dumas (default): level ranges per ha from the pooled count and whole area of approved tier A surveys", () => {
  expect(AREAS.map((a) => { const r = by(a.id).range!, [, lo, hi] = inUnit(r); return `${rangeLabel(r)} (${sig(lo)} to ${sig(hi)} per ha)`; })).toEqual([
    "Non-outbreak (4.00 to 10.4 per ha)", // a1: 19 COTS in 28,600 m², 6.64 per ha
    "Non-outbreak (0.92 to 5.44 per ha)", // a2: 6 in 24,000 m²
    "Non-outbreak (0.12 to 3.61 per ha)", // a3: 2 in 20,000 m²
    "Non-outbreak (0.010 to 2.24 per ha)", // a4: 1 in 24,900 m²
    "No COTS Observed to Non-outbreak (0 to 1.68 per ha)", // a5: 0 in 22,000 m²
    "Non-outbreak (0.37 to 11.1 per ha)", // a6: 2 in 6,500 m²
  ]);
  expect(by("a1").range!.unit).toBe("ha");
});
test("demo sites, AIMS: level ranges per tow", () => {
  const aims = areaStats(AREAS, SURVEYS, AIMS_2024);
  expect(aims.map((x) => rangeLabel(x.range!))).toEqual([
    "Established Outbreak to Severe Outbreak", // a1: 19 COTS in 28,600 m², 1.33 per tow
    "Potential Outbreak to Severe Outbreak", // a2: 6 in 24,000 m²
    "No Outbreak to Established Outbreak", // a3: 2 in 20,000 m², manuscript example
    "No Outbreak to Established Outbreak", // a4: 1 in 24,900 m²
    "No COTS Observed to Established Outbreak", // a5: 0 in 22,000 m²
    "No Outbreak to Severe Outbreak", // a6: 2 in 6,500 m², below the old 20,000 m² minimum
  ]);
  expect(by("a1")).toMatchObject({ cots: 19, areaM2: 28600, range: { N: 19, areaM2: 28600 } }); // two surveys pooled; every COTS counts
  expect(by("a1").range!.perTow).toBeCloseTo(1.3287, 3);
  expect(by("a4").approved.map((s) => s.id)).toEqual(["sv07"]); // pending sv08 is ignored
});
test("D2: an Approved tier A survey counts before it is Official; Pending and Rejected do not", () => {
  const mk = (status: Survey["status"]): Survey => ({ ...SURVEYS.find((s) => s.id === "sv08")!, id: `x-${status}`, status });
  const a4 = (extra: Survey[]) => areaStats(AREAS, [...SURVEYS, ...extra], AIMS_2024, new Date(2026, 11, 18)).find((x) => x.area.id === "a4")!;
  expect(a4([mk("Approved")]).approved.map((s) => s.id)).toEqual(["sv07", "x-Approved"]);
  expect(a4([mk("Approved")]).range).toMatchObject({ N: 10, areaM2: 50900 });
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
