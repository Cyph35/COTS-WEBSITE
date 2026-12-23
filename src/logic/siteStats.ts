import type { Area, Survey } from "../data/seed";
import { DEFAULT_SET, levelRange, percentileRank, type LevelRange } from "./levels";

export interface AreaStat {
  area: Area; approved: Survey[]; rank: number | null; surveys: number; lastDate?: string;
  // From the pooled approved tier A surveys; undefined when the site has none. range.perTow is T = N × 2,000 ÷ A; the level is in the set's unit.
  cots?: number; areaM2?: number; density?: number; range?: LevelRange;
  place?: number; // position by density among the ranked sites, 1 = highest; ties share a place
  turbid?: boolean; // an approved survey had horizontal visibility under 6 m (manuscript 3.4.3)
  clarityUnverified?: boolean; // an approved survey has no horizontal visibility on record
  pathOnly?: Survey; countsOnly?: Survey;
}
const newest = (a: Survey[]) => [...a].sort((x, y) => y.date.localeCompare(x.date))[0];
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);
export const density100 = (s: Survey) => (s.cots / (s.areaM2 as number)) * 100;

/** Level and rank come only from approved (Approved or Official) tier A surveys in the comparison period (3.5.3 rule 1, decision D2).
 * Tier B and C are shown, never levelled or ranked. */
export function areaStats(areas: Area[], surveys: Survey[], set = DEFAULT_SET, today = new Date()): AreaStat[] {
  // Local calendar days, as survey dates are local YYYY-MM-DD; nothing dated after today counts.
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const from = set.period?.from ?? "", to = set.period?.to ?? day(today);
  const rows = areas.map((area): AreaStat => {
    const mine = surveys.filter((s) => s.areaId === area.id && s.status !== "Rejected");
    const approved = mine.filter((s) => s.tier === "A" && (s.status === "Approved" || s.status === "Official") && s.areaM2 && s.date >= from && s.date <= to);
    const base = { area, approved, rank: null, surveys: mine.length, lastDate: newest(mine)?.date,
      pathOnly: newest(mine.filter((s) => s.tier === "B" && s.status === "Approved")),
      countsOnly: newest(mine.filter((s) => s.tier === "C" && s.status === "Approved")) };
    if (!approved.length) return base;
    // The whole valid area counts, the partial last segment included.
    const cots = sum(approved.map((s) => s.cots)), areaM2 = sum(approved.map((s) => s.areaM2!));
    return { ...base, cots, areaM2, density: (cots / areaM2) * 100, range: levelRange(cots, areaM2, set),
      turbid: approved.some((s) => (s.details?.visibilityM ?? Infinity) < 6),
      clarityUnverified: approved.some((s) => !Number.isFinite(s.details?.visibilityM)) };
  });
  const ranked = rows.filter((r) => r.density !== undefined).map((r) => r.density!);
  return rows.map((r) => (r.density === undefined ? r : { ...r, rank: percentileRank(r.density, ranked, set), place: 1 + ranked.filter((d) => d > r.density!).length }));
}
