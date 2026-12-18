import { SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024 } from "./levels";
import { surveyReport, toCsv } from "./report";

const today = new Date(2026, 11, 18);
const get = (r: [string, string][], k: string) => r.find(([x]) => x === k)?.[1];

test("tier A report: count, area, density, per-tow T, site level, rank and threshold set", () => {
  const sv01 = SURVEYS.find((s) => s.id === "sv01")!;
  const r = surveyReport(sv01, SURVEYS, AIMS_2024, today);
  expect(get(r, "COTS counted")).toBe("14");
  expect(get(r, "Surveyed area (m²)")).toBe("16600");
  expect(get(r, "Density (COTS per 100 m²)")).toBe("0.08");
  expect(get(r, "This survey: COTS per tow segment (T)")).toBe("1.63");
  expect(get(r, "Site level")).toBe("Severe Outbreak");
  expect(get(r, "Removal priority rank (%)")).toMatch(/^\d+$/);
  expect(get(r, "Threshold set")).toBe(AIMS_2024.name);
  expect(get(r, "Verification")).toBe("Official");
});

test("tier B report shows count and path length and leaves area, density, level and rank empty (paper Test 1)", () => {
  const sv04 = SURVEYS.find((s) => s.id === "sv04")!;
  const r = surveyReport(sv04, SURVEYS, AIMS_2024, today);
  expect(get(r, "COTS counted")).toBe("19");
  expect(get(r, "Path length (m)")).toBe("1650");
  for (const k of ["Surveyed area (m²)", "Density (COTS per 100 m²)", "This survey: COTS per tow segment (T)", "Site level", "Removal priority rank (%)"]) expect(get(r, k)).toBe("");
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
