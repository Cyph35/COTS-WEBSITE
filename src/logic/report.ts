import { AREAS, type Area, type Survey } from "../data/seed";
import { LEVELS } from "../levelStyle";
import type { ThresholdSet } from "./levels";
import { areaStats, density100 } from "./siteStats";

// Survey report (manuscript FR): counts, density, surveyed area, level, removal priority rank and threshold set.
// One list of [field, value] feeds both the printable page and the CSV, so the two never disagree.
export function surveyReport(s: Survey, all: Survey[], set: ThresholdSet, today = new Date(), areaList: Area[] = AREAS): [string, string][] {
  const a = s.tier === "A" && s.areaM2;
  const site = a ? areaStats(areaList, all, set, today).find((x) => x.area.id === s.areaId) : undefined;
  const segs = s.segments ?? [];
  const path = s.pathM ?? s.details?.pathLengthM;
  return [
    ["Survey", s.id], ["Area", areaList.find((x) => x.id === s.areaId)?.name ?? s.areaId], ["Date", s.date], ["Tier", s.tier], ["Status", s.status],
    ["Recorded by", s.reporter], ["COTS counted", String(s.cots)],
    ["Path length (m)", s.tier === "B" && path ? String(path) : ""],
    ["Surveyed area (m²)", a ? String(s.areaM2) : ""],
    ["Density (COTS per 100 m²)", a ? density100(s).toFixed(2) : ""],
    ["This survey: COTS per tow segment (T)", a && segs.length ? (segs.reduce((n, x) => n + x, 0) / segs.length).toFixed(2) : ""],
    ["Site level", site?.level ? LEVELS[site.level].label : ""],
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
