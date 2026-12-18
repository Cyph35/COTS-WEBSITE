import { AIMS_2024, levelOf, percentileRank, validateSet, type ThresholdSet } from "./levels";

// Manuscript Table C4: exact limits and the values around them. Whole-number counts over K = 100 segments, as real N and K are integers.
const at = (T: number) => levelOf(Math.round(T * 100), 100);
test("AIMS 2024 bands exclude the lower limit and include the upper one", () => {
  expect(at(0)).toBe("none");
  expect(at(0.05)).toBe("no");
  expect(at(0.1)).toBe("no");
  expect(at(0.2)).toBe("potential");
  expect(at(0.22)).toBe("potential");
  expect(at(0.23)).toBe("established");
  expect(at(1)).toBe("established");
  expect(at(1.2)).toBe("severe");
});
test("method PDF worked example: N = 5 in K = 10 segments gives T = 0.5, Established", () => expect(levelOf(5, 10)).toBe("established"));
test("one segment short of 20,000 m2 shows Density Only", () => {
  expect(levelOf(5, 9)).toBe("density_only");
  expect(levelOf(0, 0)).toBe("density_only");
});
test("the engine follows another threshold set, not the AIMS numbers", () => {
  const other: ThresholdSet = { ...AIMS_2024, name: "test set", limits: [1, 2, 3], segmentM2: 1000, minAreaM2: 5000 };
  expect(levelOf(15, 10, other)).toBe("potential"); // T = 1.5
  expect(levelOf(5, 4, other)).toBe("density_only"); // 4,000 m2 < 5,000
  expect(levelOf(5, 5, other)).toBe("no"); // T = 1, area exactly 5,000
});
test("rank P = (B + 0.5E) / n x 100, as in the method PDF five-site table", () => {
  const d = [0.6, 1.1, 2.5, 2.5, 4.0];
  expect(d.map((v) => percentileRank(v, d))).toEqual([10, 30, 60, 60, 90]);
  expect(percentileRank(1, [0, 1, 2, 3])).toBeNull(); // fewer than 5 sites
});
test("real N / K pairs at the limits", () => {
  expect(levelOf(1, 10)).toBe("no");
  expect(levelOf(3, 30)).toBe("no");
  expect(levelOf(11, 50)).toBe("potential");
  expect(levelOf(12, 50)).toBe("established");
  expect(levelOf(10, 10)).toBe("established");
  expect(levelOf(11, 10)).toBe("severe");
});
test("settings validation follows manuscript Table 31", () => {
  expect(validateSet(AIMS_2024)).toEqual({});
  expect(Object.keys(validateSet({ ...AIMS_2024, name: " ", limits: [0.2, 0.1, 1], minAreaM2: 0, segmentM2: -1, minSites: 4, period: { from: "2026-05-01", to: "2026-01-01" } })).sort())
    .toEqual(["limits", "minAreaM2", "minSites", "name", "period", "segmentM2"]);
  expect(validateSet({ ...AIMS_2024, limits: [0, 0.22, 1] }).limits).toBeTruthy(); // must be positive
  expect(validateSet({ ...AIMS_2024, minSites: 5.5 }).minSites).toBeTruthy();
  expect(validateSet({ ...AIMS_2024, limits: [0.11, 0.22, 1] }).name).toMatch(/new name/); // changed values keep the default name
});
