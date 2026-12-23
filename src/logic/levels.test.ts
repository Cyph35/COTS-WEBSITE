import cases from "./levels_cases.json"; // copy of tests/fixtures/levels_cases.json; tests/test_levels.py keeps them identical
import { AIMS_2024, bandsText, DEFAULT_SET, DUMAS_2020, inUnit, levelOf, levelRange, limitsOf, loadSet, percentileRank, perHectare, poissonInterval, provisionalRange, validateSet, withLimits } from "./levels";
import { rangeLabel } from "../levelStyle";
import { SURVEYS } from "../data/seed";

// Shared cases made by the Python counter from the same rules (cots_counter/levels.py), so the two never drift apart.
const fixture = cases as {
  tow_area_m2: number; confidence: number;
  range_cases: { count: number; area_m2: number; per_tow: number; lower: number; upper: number; lower_level: string; upper_level: string; range: string }[];
  level_cases: { per_tow: number; level: string }[];
};
const keyOf = (label: string) => AIMS_2024.levels.find((l) => l.label === label)?.key;
const A = AIMS_2024;
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-7 * Math.max(1, b));

test("fixture uses the fixed tow segment and confidence", () => {
  expect(fixture.tow_area_m2).toBe(2000);
  expect(fixture.confidence).toBe(0.95);
});
test.each(fixture.range_cases)("range: $count COTS in $area_m2 m² gives $range", (c) => {
  const r = levelRange(c.count, c.area_m2, A);
  close(r.perTow, c.per_tow); close(r.lower, c.lower); close(r.upper, c.upper);
  expect([r.low, r.high]).toEqual([keyOf(c.lower_level), keyOf(c.upper_level)]);
  expect(rangeLabel(r)).toBe(c.range);
});
test.each(fixture.level_cases)("band: $per_tow per tow is $level", (c) => expect(levelOf(c.per_tow, A)).toBe(keyOf(c.level)));

test("manuscript examples: 1 in 100 m² is 0.51 to 111 per tow; 2 in 20,000 m² is 0.02 to 0.72; 11 in 100,000 m² is 0.22", () => {
  const a = levelRange(1, 100, A), b = levelRange(2, 20000, A);
  expect([a.perTow, +a.lower.toFixed(2), Math.round(a.upper)]).toEqual([20, 0.51, 111]);
  expect([b.perTow, +b.lower.toFixed(2), +b.upper.toFixed(2)]).toEqual([0.2, 0.02, 0.72]);
  expect(levelRange(11, 100000, A).perTow).toBeCloseTo(0.22, 12);
});
test("N = 0: lower limit 0 (No COTS Observed); upper is -ln(0.025)", () => {
  expect(poissonInterval(0)).toEqual([0, expect.closeTo(-Math.log(0.025), 9)]);
  expect(levelRange(0, 100, A).low).toBe("none");
  expect(levelRange(0, 100).low).toBe("none");
});
test("small area gives a wide range, larger area a narrow one; no minimum area", () => {
  expect(rangeLabel(levelRange(1, 50, A))).toBe("Severe Outbreak"); // lower limit 0.0253 COTS × 40 tows = 1.01 per tow
  expect(rangeLabel(levelRange(0, 1, A))).toBe("No COTS Observed to Severe Outbreak");
  expect(rangeLabel(levelRange(5, 250000, A))).toBe("No Outbreak");
});
test("large counts stay finite and close to N ± 1.96 √N", () => {
  const [lo, hi] = poissonInterval(10000);
  expect(lo).toBeGreaterThan(10000 - 2 * 100); expect(hi).toBeLessThan(10000 + 2.1 * 100);
});
test("AIMS bands at the exact limits: lower limit excluded, upper included, for changed limits too", () => {
  const other = withLimits({ ...AIMS_2024, name: "test set" }, [0.4, 0.8, 2]);
  expect([0, 0.4, 0.4000001, 0.8, 2, 2.0000001].map((t) => levelOf(t, other))).toEqual(["none", "no", "potential", "potential", "established", "severe"]);
  // Table C4 TC-11 and TC-12 with the alternative set
  expect(rangeLabel(levelRange(10, 20000, other))).toBe("Potential Outbreak to Established Outbreak");
  expect(rangeLabel(levelRange(3, 2000, other))).toBe("Potential Outbreak to Severe Outbreak");
});
test("density per hectare carries the 95% interval of the count", () => {
  const r = levelRange(1, 100, A);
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
  expect(validateSet(DUMAS_2020)).toEqual({});
  expect(Object.keys(validateSet(withLimits({ ...AIMS_2024, name: " ", minSites: 4, period: { from: "2026-05-01", to: "2026-01-01" } }, [0.2, 0.1, 1]))).sort())
    .toEqual(["limits", "minSites", "name", "period"]);
  expect(validateSet(withLimits(AIMS_2024, [0, 0.22, 1])).limits).toBeTruthy(); // must be positive
  expect(validateSet({ ...AIMS_2024, minSites: 5.5 }).minSites).toBeTruthy();
  expect(validateSet(withLimits(AIMS_2024, [0.11, 0.22, 1])).name).toMatch(/new name/); // changed values keep the published name
  expect(validateSet(withLimits({ ...DUMAS_2020, name: "x" }, [100, 15])).limits).toBeTruthy(); // increasing
  expect(validateSet({ ...DUMAS_2020, name: "x", levels: AIMS_2024.levels }).limits).toBeTruthy(); // count matches the set
  expect(validateSet(withLimits(DUMAS_2020, [20, 100])).name).toMatch(/new name/);
});
test("saved settings load from their published set; old AIMS-shaped settings load as AIMS with their limits", () => {
  // Saved before the revised method: name, three per-tow limits, segment and minimum area keys.
  const old = loadSet({ name: "SBPS 2026", limits: [0.11, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 6, period: null });
  expect(old).toEqual(withLimits({ ...AIMS_2024, name: "SBPS 2026", minSites: 6 }, [0.11, 0.22, 1]));
  expect(levelRange(1, 100, old).high).toBe("severe");
  expect(loadSet({ name: "AIMS (2024): system default threshold set", limits: [0.1, 0.22, 1], minSites: 5, period: null })).toEqual(AIMS_2024);
  // Saved under the earlier name "AIMS (2024)": the published values, so today's name.
  expect(loadSet(JSON.parse(JSON.stringify({ ...AIMS_2024, name: "AIMS (2024)", short: "AIMS (2024)" })))).toEqual(AIMS_2024);
  expect(loadSet(null)).toEqual(AIMS_2024);
  expect(loadSet({ id: "nope" })).toEqual(AIMS_2024);
  expect(loadSet(JSON.parse(JSON.stringify(DUMAS_2020)))).toEqual(DUMAS_2020); // still selectable
  const mine = withLimits({ ...DUMAS_2020, name: "SBPS 2027" }, [20, 100]);
  expect(loadSet(JSON.parse(JSON.stringify(mine)))).toEqual(mine);
  // Stored words never override the published set's labels and unit.
  expect(loadSet({ ...mine, unit: "tow", levels: mine.levels.map((l) => ({ ...l, label: "x" })) })).toEqual(mine);
  expect(loadSet({ ...mine, levels: mine.levels.slice(1) })).toEqual(DUMAS_2020); // damaged: the published set
});

test("AIMS (2024a) is the system default, named as in the manuscript (1.4, 3.5.3), per tow", () => {
  expect(DEFAULT_SET).toBe(AIMS_2024);
  expect(AIMS_2024).toMatchObject({ name: "AIMS (2024a): system default threshold set", short: "AIMS (2024a)", unit: "tow" });
  // Old names of the published set cannot be given to changed values.
  for (const name of ["AIMS (2024a)", "AIMS (2024)", "AIMS (2024): system default threshold set"])
    expect(validateSet(withLimits({ ...AIMS_2024, name }, [0.11, 0.22, 1])).name).toMatch(/new name/);
});
// Dumas et al. (2020): non outbreak below 15 COTS per ha, potential 15 to 100, confirmed above 100 (manuscript 2.2.3).
test("Dumas is selectable, per hectare, with its own words", () => {
  expect(DUMAS_2020).toMatchObject({ name: "Dumas et al. (2020)", unit: "ha" });
  expect(DUMAS_2020.levels.map((l) => l.label)).toEqual(["No COTS Observed", "Non-outbreak", "Potential outbreak", "Confirmed outbreak"]);
  expect(limitsOf(DUMAS_2020)).toEqual([15, 100]);
  expect(limitsOf(AIMS_2024)).toEqual([0.1, 0.22, 1]);
  expect(bandsText(DUMAS_2020)).toEqual(["Non-outbreak: above 0 to below 15", "Potential outbreak: from 15 to 100", "Confirmed outbreak: above 100"]);
  expect(bandsText(AIMS_2024)[0]).toBe("No Outbreak: above 0 to 0.1");
});
test.each([[0, "none"], [0.001, "no"], [14.99, "no"], [15, "potential"], [100, "potential"], [100.01, "severe"]] as const)(
  "Dumas edge: %s COTS per ha is %s", (d, key) => expect(levelOf(d, DUMAS_2020)).toBe(key));
test.each([
  // count, area m², density per ha, range per ha, range in words
  [2, 1000, 20, [2.42, 72.2], "Non-outbreak to Potential outbreak"],
  [1, 100, 100, [2.53, 557], "Non-outbreak to Confirmed outbreak"],
  [0, 100, 0, [0, 369], "No COTS Observed to Confirmed outbreak"],
  [0, 100000, 0, [0, 0.369], "No COTS Observed to Non-outbreak"],
  [150, 10000, 150, [127, 176], "Confirmed outbreak"],
  [50, 10000, 50, [37.1, 65.9], "Potential outbreak"],
  [19, 28600, 6.64, [4.0, 10.4], "Non-outbreak"],
] as const)("Dumas: %s COTS in %s m² is %s per ha", (N, area, d, [lo, hi], words) => {
  const r = levelRange(N, area, DUMAS_2020), [v, l, h] = inUnit(r);
  expect(r.unit).toBe("ha");
  expect(v).toBeCloseTo(d, 2);
  expect(+l.toPrecision(3)).toBe(lo); expect(+h.toPrecision(3)).toBe(hi);
  expect(rangeLabel(r)).toBe(words);
  expect(r.label).toBe(words); // stored with the range
});
test("a range stored before the sets had units reads as AIMS words", () => {
  expect(rangeLabel({ low: "established", high: "severe" })).toBe("Established Outbreak to Severe Outbreak");
  expect(rangeLabel({ low: "severe", high: "severe" })).toBe("Severe Outbreak");
});
