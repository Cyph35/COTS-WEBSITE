import cases from "../../../tests/fixtures/levels_cases.json";
import { AIMS_2024, levelOf, levelRange, percentileRank, perHectare, poissonInterval, provisionalRange, validateSet, type LevelKey, type ThresholdSet } from "./levels";
import { rangeLabel, LEVELS } from "../levelStyle";
import { SURVEYS } from "../data/seed";

// Shared cases made by the Python counter from the same rules (cots_counter/levels.py), so the two never drift apart.
const fixture = cases as {
  tow_area_m2: number; confidence: number;
  range_cases: { count: number; area_m2: number; per_tow: number; lower: number; upper: number; lower_level: string; upper_level: string; range: string }[];
  level_cases: { per_tow: number; level: string }[];
};
const keyOf = (label: string) => (Object.keys(LEVELS) as LevelKey[]).find((k) => LEVELS[k].label === label);
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-7 * Math.max(1, b));

test("fixture uses the fixed tow segment and confidence", () => {
  expect(fixture.tow_area_m2).toBe(2000);
  expect(fixture.confidence).toBe(0.95);
});
test.each(fixture.range_cases)("range: $count COTS in $area_m2 m² gives $range", (c) => {
  const r = levelRange(c.count, c.area_m2);
  close(r.perTow, c.per_tow); close(r.lower, c.lower); close(r.upper, c.upper);
  expect([r.low, r.high]).toEqual([keyOf(c.lower_level), keyOf(c.upper_level)]);
  expect(rangeLabel(r)).toBe(c.range);
});
test.each(fixture.level_cases)("band: $per_tow per tow is $level", (c) => expect(levelOf(c.per_tow)).toBe(keyOf(c.level)));

test("manuscript examples: 1 in 100 m² is 0.51 to 111 per tow; 2 in 20,000 m² is 0.02 to 0.72; 11 in 100,000 m² is 0.22", () => {
  const a = levelRange(1, 100), b = levelRange(2, 20000);
  expect([a.perTow, +a.lower.toFixed(2), Math.round(a.upper)]).toEqual([20, 0.51, 111]);
  expect([b.perTow, +b.lower.toFixed(2), +b.upper.toFixed(2)]).toEqual([0.2, 0.02, 0.72]);
  expect(levelRange(11, 100000).perTow).toBeCloseTo(0.22, 12);
});
test("N = 0: lower limit 0 (No COTS Observed); upper is -ln(0.025)", () => {
  expect(poissonInterval(0)).toEqual([0, expect.closeTo(-Math.log(0.025), 9)]);
  expect(levelRange(0, 100).low).toBe("none");
});
test("small area gives a wide range, larger area a narrow one; no minimum area", () => {
  expect(rangeLabel(levelRange(1, 50))).toBe("Severe Outbreak"); // lower limit 0.0253 COTS × 40 tows = 1.01 per tow
  expect(rangeLabel(levelRange(0, 1))).toBe("No COTS Observed to Severe Outbreak");
  expect(rangeLabel(levelRange(5, 250000))).toBe("No Outbreak");
});
test("large counts stay finite and close to N ± 1.96 √N", () => {
  const [lo, hi] = poissonInterval(10000);
  expect(lo).toBeGreaterThan(10000 - 2 * 100); expect(hi).toBeLessThan(10000 + 2.1 * 100);
});
test("bands at the exact limits: lower limit excluded, upper included, for any threshold set", () => {
  const other: ThresholdSet = { ...AIMS_2024, name: "test set", limits: [0.4, 0.8, 2] };
  expect([0, 0.4, 0.4000001, 0.8, 2, 2.0000001].map((t) => levelOf(t, other))).toEqual(["none", "no", "potential", "potential", "established", "severe"]);
  // Table C4 TC-11 and TC-12 with the alternative set
  expect(rangeLabel(levelRange(10, 20000, other))).toBe("Potential Outbreak to Established Outbreak");
  expect(rangeLabel(levelRange(3, 2000, other))).toBe("Potential Outbreak to Severe Outbreak");
});
test("density per hectare carries the 95% interval of the count", () => {
  const r = levelRange(1, 100);
  const [d, lo, hi] = perHectare(r);
  expect(d).toBe(100); close(lo, r.countLow * 100); close(hi, r.countHigh * 100);
});
test("provisional range of one survey: tier A with an area only", () => {
  const sv08 = SURVEYS.find((s) => s.id === "sv08")!; // Pending Review, 9 COTS in 26,000 m²
  expect(provisionalRange(sv08)).toMatchObject({ N: 9, areaM2: 26000 });
  expect(provisionalRange(SURVEYS.find((s) => s.tier === "B")!)).toBeNull();
  expect(provisionalRange({ ...sv08, areaM2: undefined })).toBeNull();
});
test("rank P = (B + 0.5E) / n x 100, as in the method PDF five-site table", () => {
  const d = [0.6, 1.1, 2.5, 2.5, 4.0];
  expect(d.map((v) => percentileRank(v, d))).toEqual([10, 30, 60, 60, 90]);
  expect(percentileRank(1, [0, 1, 2, 3])).toBeNull(); // fewer than 5 sites
});
test("settings validation follows manuscript Table 31", () => {
  expect(validateSet(AIMS_2024)).toEqual({});
  expect(Object.keys(validateSet({ ...AIMS_2024, name: " ", limits: [0.2, 0.1, 1], minSites: 4, period: { from: "2026-05-01", to: "2026-01-01" } })).sort())
    .toEqual(["limits", "minSites", "name", "period"]);
  expect(validateSet({ ...AIMS_2024, limits: [0, 0.22, 1] }).limits).toBeTruthy(); // must be positive
  expect(validateSet({ ...AIMS_2024, minSites: 5.5 }).minSites).toBeTruthy();
  expect(validateSet({ ...AIMS_2024, limits: [0.11, 0.22, 1] }).name).toMatch(/new name/); // changed values keep the default name
});
test("settings saved before the revised method (with segment and minimum area keys) still validate and apply", () => {
  const old = { ...AIMS_2024, segmentM2: 2000, minAreaM2: 20000 };
  expect(validateSet(old)).toEqual({});
  expect(levelRange(1, 100, old).high).toBe("severe");
});
