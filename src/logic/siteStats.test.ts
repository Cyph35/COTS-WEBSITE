import { AREAS, SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024, type ThresholdSet } from "./levels";
import { areaStats } from "./siteStats";

const stats = areaStats(AREAS, SURVEYS);
const by = (id: string) => stats.find((r) => r.area.id === id)!;

test("demo sites cover every level from pooled Official tier A surveys", () => {
  expect(AREAS.map((a) => by(a.id).level)).toEqual(["severe", "established", "potential", "no", "none", "density_only"]);
  expect(by("a1")).toMatchObject({ N: 18, K: 14, cots: 19, areaM2: 28600 }); // two surveys pooled; the leftover COTS counts in cots, not in N
  expect(by("a4").officials.map((s) => s.id)).toEqual(["sv07"]); // pending sv08 is ignored
});
test("tier B and C never give a level, density or rank", () => {
  const only = areaStats(AREAS, SURVEYS.filter((s) => s.tier !== "A"));
  expect(only.every((r) => r.level === undefined && r.density === undefined && r.rank === null)).toBe(true);
  expect(by("a2").pathOnly?.tier).toBe("B");
  expect(by("a3").countsOnly?.tier).toBe("C");
});
test("all six sites with approved tier A surveys are ranked by pooled density, including the Density Only site", () => {
  expect(stats.every((r) => r.rank !== null)).toBe(true);
  expect(by("a1").rank).toBeCloseTo(91.67, 1);
  expect(by("a5").rank).toBeCloseTo(8.33, 1);
});
test("comparison period keeps only surveys from its first to its last day; none means up to today", () => {
  const mk = (id: string, date: string): Survey => ({ ...SURVEYS[0], id, date });
  const extra = [mk("old", "2020-01-01"), mk("edge", "2026-01-01"), mk("future", "2026-12-19")];
  const ids = (period: ThresholdSet["period"]) => areaStats(AREAS, [...SURVEYS, ...extra], { ...AIMS_2024, period }, new Date(2026, 11, 18, 3))
    .find((x) => x.area.id === "a1")!.officials.map((s) => s.id).sort();
  expect(ids({ from: "2026-01-01", to: "2026-10-31" })).toEqual(["edge", "sv02"]);
  expect(ids(null)).toEqual(["edge", "old", "sv01", "sv02"]);
});
