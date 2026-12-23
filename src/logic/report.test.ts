import { SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024, DUMAS_2020 } from "./levels";
import { surveyReport, toCsv } from "./report";

const today = new Date(2026, 11, 18);
const get = (r: [string, string][], k: string) => r.find(([x]) => x === k)?.[1];

test("tier A report: count, area, density, per-tow T, site level, rank and threshold set", () => {
  const sv01 = SURVEYS.find((s) => s.id === "sv01")!;
  const r = surveyReport(sv01, SURVEYS, AIMS_2024, today);
  expect(get(r, "COTS counted")).toBe("220");
  expect(get(r, "Surveyed area (m²)")).toBe("16600");
  expect(get(r, "Density (COTS per 100 m²)")).toBe("1.33");
  expect(get(r, "This survey: COTS per tow (T)")).toBe("26.51"); // 220 × 2,000 ÷ 16,600
  expect(get(r, "Site level")).toBe("Severe Outbreak"); // a1 pooled: 350 COTS in 28,600 m², 22.0 to 27.2 per tow
  expect(get(r, "Site COTS and surveyed area, pooled")).toBe("350 COTS in 28600 m²");
  expect(get(r, "Site COTS per tow (T)")).toMatch(/^24\.5 \(95% range 22\.0 to 27\.2\)$/);
  expect(get(r, "Site apparent density (COTS per ha)")).toMatch(/^122 \(95% interval of the count 110 to 136\)$/);
  expect(get(r, "Removal priority rank (%)")).toMatch(/^\d+$/);
  expect(get(r, "Threshold set")).toBe(AIMS_2024.name);
  expect(get(r, "Verification")).toBe("Official");
});

test("Dumas: per ha site density and range, set, unit and limits; no per-tow rows", () => {
  const r = surveyReport(SURVEYS.find((s) => s.id === "sv01")!, SURVEYS, DUMAS_2020, today);
  expect(get(r, "Site level")).toBe("Confirmed outbreak"); // 110 to 136 per ha, all above 100
  expect(get(r, "Site apparent density (COTS per ha)")).toMatch(/^122 \(95% interval of the count 110 to 136\)$/);
  expect(get(r, "Threshold set")).toBe("Dumas et al. (2020)");
  expect(get(r, "Level unit")).toBe("COTS per ha");
  expect(get(r, "Level limits")).toBe("Non-outbreak: above 0 to below 15; Potential outbreak: from 15 to 100; Confirmed outbreak: above 100");
  expect(r.map(([k]) => k).filter((k) => /per tow/.test(k))).toEqual([]);
  expect(get(surveyReport(SURVEYS.find((s) => s.id === "sv01")!, SURVEYS, AIMS_2024, today), "Level unit")).toBe("COTS per tow");
});

test("tier B report shows count and path length and leaves area, density, level and rank empty (paper Test 1)", () => {
  const sv04 = SURVEYS.find((s) => s.id === "sv04")!;
  const r = surveyReport(sv04, SURVEYS, AIMS_2024, today);
  expect(get(r, "COTS counted")).toBe("19");
  expect(get(r, "Path length (m)")).toBe("1650");
  for (const k of ["Surveyed area (m²)", "Density (COTS per 100 m²)", "This survey: COTS per tow (T)", "Site level", "Site COTS per tow (T)", "Site apparent density (COTS per ha)", "Removal priority rank (%)", "COTS per minute of footage"]) expect(get(r, k)).toBe("");
  expect(get(r, "Verification")).toBe("Approved, unverified (tier B)");
});

test("CSV: header row and one value row, quoted where needed, spreadsheet formulas neutralised", () => {
  expect(toCsv([["a", "1"], ["b, c", 'say "hi"'], ["d", "=SUM(A1)"], ["e", "-1.5"], ["f", "\t=1"]])).toBe('a,"b, c",d,e,f\r\n1,"say ""hi""",\'=SUM(A1),-1.5,\'\t=1\r\n');
});

test("reviewer and remarks appear when present", () => {
  const s: Survey = { ...SURVEYS[0], review: { by: "analyst2", at: "2026-12-10T02:00:00.000Z", decision: "Approved", remarks: "ok" } };
  const r = surveyReport(s, SURVEYS, AIMS_2024, today);
  expect(get(r, "Approved by")).toBe("analyst2");
  expect(get(r, "Remarks")).toBe("ok");
});

test("tier C report: COTS per minute of footage only, no density, level or rank", () => {
  const sv06 = SURVEYS.find((s) => s.id === "sv06")!; // 11 COTS in 14 minutes
  const r = surveyReport(sv06, SURVEYS, AIMS_2024, today);
  expect(get(r, "COTS per minute of footage")).toBe("0.79");
  for (const k of ["Surveyed area (m²)", "Density (COTS per 100 m²)", "Site level", "Removal priority rank (%)"]) expect(get(r, k)).toBe("");
});

test("D2: an Approved (not yet Official) tier A survey already counts toward the site range", () => {
  const sv08 = { ...SURVEYS.find((s) => s.id === "sv08")!, status: "Approved" as const };
  const all = SURVEYS.map((s) => (s.id === "sv08" ? sv08 : s));
  expect(get(surveyReport(sv08, all, AIMS_2024, today), "Site COTS and surveyed area, pooled")).toBe("10 COTS in 146000 m²");
});

test("every report states how the survey was filmed; tier B names its path source; flags and GPX mean speed appear (3.5.2, 3.5.3, FR-22)", () => {
  const sv05 = SURVEYS.find((s) => s.id === "sv05")!;
  expect(get(surveyReport(sv05, SURVEYS, AIMS_2024, today), "How filmed")).toBe("Snorkel");
  const r = surveyReport(SURVEYS.find((s) => s.id === "sv04")!, SURVEYS, AIMS_2024, today);
  expect([get(r, "How filmed"), get(r, "Path length source"), get(r, "Mean speed along the path"), get(r, "Flags")]).toEqual(["Scuba", "Declared length", "", ""]);
  const gpx = { name: "t.gpx", points: 10, distanceM: 1800, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:30:00Z" };
  const s: Survey = { ...sv05, details: { ...sv05.details!, gpx, flags: ["Start point lies outside the area polygon"] } };
  const r2 = surveyReport(s, SURVEYS, AIMS_2024, today);
  expect(get(r2, "Mean speed along the path")).toBe("1.00 m/s (1.9 knots, 3.6 km/h)");
  expect(get(r2, "Flags")).toBe("Start point lies outside the area polygon");
});
