import { SURVEYS, type Survey } from "../data/seed";
import { AIMS_2024, DUMAS_2020 } from "./levels";
import { buildAreaReport } from "./areaReport";

const now = new Date(2026, 11, 18, 9, 0);
const get = (r: [string, string][], k: string) => r.find(([x]) => x === k)?.[1];

test("collects Approved and Official surveys of the area in the period, with level, rank and roll-ups", () => {
  const r = buildAreaReport("a2", "2026-11-01", "2026-12-31", SURVEYS, AIMS_2024, "analyst1", now)!;
  expect(r.evidence.slice(1).map((row) => row[0])).toEqual(["sv03", "sv04"]);
  expect(get(r.header, "Period")).toBe("2026-11-01 to 2026-12-31");
  expect(get(r.result, "Site level")).toBe("Established Outbreak to Severe Outbreak"); // 12 COTS in 30,000 m², 0.41 to 1.40 per tow
  expect(get(r.result, "COTS and surveyed area, tier A pooled")).toBe("12 COTS in 30000 m²");
  expect(get(r.result, "COTS per tow (T), pooled")).toMatch(/^0\.80 \(95% range 0\.41 to 1\.40\)$/);
  expect(r.site.range).toMatchObject({ low: "established", high: "severe" });
  expect(get(r.result, "Removal priority rank (%)")).toMatch(/^\d+$/);
  expect(get(r.rollups, "Surveys")).toBe("2");
  expect(get(r.rollups, "Tier A / B / C")).toBe("1 / 1 / 0");
  expect(get(r.rollups, "COTS counted, all reports")).toBe("31");
  expect(get(r.rollups, "Unverified reports (tier B or C)")).toBe("1");
});

test("Dumas: the report stores the set, unit, limits and range words, per ha only", () => {
  const r = buildAreaReport("a2", "2026-11-01", "2026-12-31", SURVEYS, DUMAS_2020, "analyst1", now)!;
  expect(get(r.header, "Threshold set")).toBe("Dumas et al. (2020)");
  expect(get(r.header, "Level unit")).toBe("COTS per ha");
  expect(get(r.header, "Level limits")).toMatch(/^Non-outbreak: above 0 to below 15;/);
  expect(get(r.result, "Site level")).toBe("Non-outbreak"); // 12 COTS in 30,000 m², 2.07 to 6.99 per ha
  expect(get(r.result, "COTS per tow (T), pooled")).toBeUndefined();
  expect(r.site.range).toMatchObject({ low: "no", high: "no", unit: "ha", label: "Non-outbreak" });
  expect(get(buildAreaReport("a2", "2026-11-01", "2026-12-31", SURVEYS, AIMS_2024, "analyst1", now)!.header, "Level unit")).toBe("COTS per tow");
});

test("tier B and C rows are marked unverified; position and scale sources shown", () => {
  const r = buildAreaReport("a2", "2026-11-01", "2026-12-31", SURVEYS, AIMS_2024, "analyst1", now)!;
  const head = r.evidence[0];
  const sv04 = r.evidence.find((row) => row[0] === "sv04")!;
  expect(sv04[head.indexOf("Verification")]).toBe("Unverified (tier B)");
  expect(sv04[head.indexOf("Scale source")]).toBe("declared path length");
  const sv03 = r.evidence.find((row) => row[0] === "sv03")!;
  expect(sv03[head.indexOf("Verification")]).toBe("Official");
  expect(sv03[head.indexOf("Position source")]).toBe("GPX track");
});

test("pending, rejected and out-of-period surveys are left out; none left gives null", () => {
  const extra: Survey = { ...SURVEYS.find((s) => s.id === "sv03")!, id: "sv99", status: "Rejected" };
  expect(buildAreaReport("a2", "2026-11-01", "2026-12-31", [...SURVEYS, extra], AIMS_2024, "analyst1", now)!.evidence.map((r) => r[0])).not.toContain("sv99");
  expect(buildAreaReport("a2", "2025-01-01", "2025-12-31", SURVEYS, AIMS_2024, "analyst1", now)).toBeNull();
  expect(buildAreaReport("a4", "2026-12-01", "2026-12-31", SURVEYS, AIMS_2024, "analyst1", now)).toBeNull(); // sv08 is only Pending Review
});

test("scale source names the preset and swath saved with the survey, not its id", () => {
  const preset = { id: "p1", name: "Tow height 1.5 m", heightM: 1.5, swathM: 2, swathRangeM: 0.1, laybackM: 6, calibratedOn: "2026-10-12", active: true };
  const s = { ...SURVEYS.find((x) => x.id === "sv03")!, details: { presetId: "p1", preset, positionSource: "gpx" } } as (typeof SURVEYS)[number];
  const r = buildAreaReport("a2", "2026-11-01", "2026-12-31", [s], AIMS_2024, "analyst1", new Date("2026-12-19"))!;
  expect(r.evidence[1][r.evidence[0].indexOf("Scale source")]).toBe("height preset Tow height 1.5 m, swath 2 m");
});
