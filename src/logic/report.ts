import { AREAS, type Area, type Survey } from "../data/seed";
import { rangeLabel } from "../levelStyle";
import { perHectare, sig, TOW_M2, type LevelRange, type ThresholdSet } from "./levels";
import { areaStats, density100 } from "./siteStats";

// "0.80 to 2.1" style interval text, shared by the survey and area reports.
export const perTowText = (r: LevelRange) => `${sig(r.perTow)} (95% range ${sig(r.lower)} to ${sig(r.upper)})`;
export const perHaText = (r: LevelRange) => { const [d, lo, hi] = perHectare(r); return `${sig(d)} (95% interval of the count ${sig(lo)} to ${sig(hi)})`; };

// Survey report (manuscript FR): counts, density, surveyed area, level range, removal priority rank and threshold set.
// The site rows store the range at generation time, so a saved report never changes (3.5.3 rule 3).
// One list of [field, value] feeds both the printable page and the CSV, so the two never disagree.
export function surveyReport(s: Survey, all: Survey[], set: ThresholdSet, today = new Date(), areaList: Area[] = AREAS): [string, string][] {
  const a = s.tier === "A" && s.areaM2;
  const site = a ? areaStats(areaList, all, set, today).find((x) => x.area.id === s.areaId) : undefined;
  const path = s.pathM ?? s.details?.pathLengthM;
  return [
    ["Survey", s.id], ["Area", areaList.find((x) => x.id === s.areaId)?.name ?? s.areaId], ["Date", s.date], ["Tier", s.tier], ["Status", s.status],
    ["Recorded by", s.reporter], ["COTS counted", String(s.cots)],
    ["Path length (m)", s.tier === "B" && path ? String(path) : ""],
    // Tier C (3.5.2): counts per minute only. The early-warning rule "will be set with SBPS-PAMO", so no flag is shown yet.
    ["COTS per minute of footage", s.tier === "C" && s.minutes > 0 ? (s.cots / s.minutes).toFixed(2) : ""],
    ["Surveyed area (m²)", a ? String(s.areaM2) : ""],
    ["Density (COTS per 100 m²)", a ? density100(s).toFixed(2) : ""],
    ["This survey: COTS per tow (T)", a ? ((s.cots * TOW_M2) / s.areaM2!).toFixed(2) : ""],
    ["Site level", site?.range ? rangeLabel(site.range) : ""],
    ["Site COTS and surveyed area, pooled", site?.range ? `${site.range.N} COTS in ${site.range.areaM2} m²` : ""],
    ["Site COTS per tow (T)", site?.range ? perTowText(site.range) : ""],
    ["Site apparent density (COTS per ha)", site?.range ? perHaText(site.range) : ""],
    ["Removal priority rank (%)", site?.rank != null ? String(Math.round(site.rank)) : ""],
    ["Threshold set", a ? set.name : ""],
    ["Verification", s.status === "Official" ? "Official" : s.tier === "A" ? `${s.status}, not yet Official` : `Approved, unverified (tier ${s.tier})`],
    ["Approved by", s.review?.decision === "Approved" ? s.review.by : ""],
    ["Approved at", s.review?.decision === "Approved" ? s.review.at : ""],
    ["Remarks", s.review?.remarks ?? ""],
    ["Report generated", s.report ? `${s.report.at} by ${s.report.by}` : ""],
  ];
}

// A cell starting with = + - @ is run as a formula by spreadsheets; prefix ' unless it is a plain number.
const cell = (v: string) => {
  const safe = /^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
export const csvTable = (rows: string[][]) => rows.map((r) => r.map(cell).join(",") + "\r\n").join("");
export const toCsv = (rows: [string, string][]) => csvTable([rows.map(([k]) => k), rows.map(([, v]) => v)]);
