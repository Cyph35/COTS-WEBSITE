import type { Area, Survey } from "../data/seed";
import { AIMS_2024, levelOf, percentileRank, type LevelResult } from "./levels";

export interface AreaStat {
  area: Area; officials: Survey[]; rank: number | null; surveys: number; lastDate?: string;
  // From the pooled Official tier A surveys; undefined when the site has none.
  cots?: number; areaM2?: number; density?: number; N?: number; K?: number; T?: number; level?: LevelResult;
  place?: number; // position by density among the ranked sites, 1 = highest; ties share a place
  turbid?: boolean; // an Official survey had horizontal visibility under 6 m (manuscript 3.4.3)
  clarityUnverified?: boolean; // an Official survey has no horizontal visibility on record
  pathOnly?: Survey; countsOnly?: Survey;
}
const newest = (a: Survey[]) => [...a].sort((x, y) => y.date.localeCompare(x.date))[0];
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);
export const density100 = (s: Survey) => (s.cots / (s.areaM2 as number)) * 100;

/** Level and rank come only from Official tier A surveys in the comparison period. Tier B and C are shown, never levelled or ranked. */
export function areaStats(areas: Area[], surveys: Survey[], set = AIMS_2024, today = new Date()): AreaStat[] {
  // Local calendar days, as survey dates are local YYYY-MM-DD; nothing dated after today counts.
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const from = set.period?.from ?? "", to = set.period?.to ?? day(today);
  const rows = areas.map((area): AreaStat => {
    const mine = surveys.filter((s) => s.areaId === area.id && s.status !== "Rejected");
    const officials = mine.filter((s) => s.tier === "A" && s.status === "Official" && s.areaM2 && s.date >= from && s.date <= to);
    const base = { area, officials, rank: null, surveys: mine.length, lastDate: newest(mine)?.date,
      pathOnly: newest(mine.filter((s) => s.tier === "B" && s.status === "Approved")),
      countsOnly: newest(mine.filter((s) => s.tier === "C" && s.status === "Approved")) };
    if (!officials.length) return base;
    // Leftover pieces shorter than a segment stay in the count and density, not in N and K.
    const cots = sum(officials.map((s) => s.cots)), areaM2 = sum(officials.map((s) => s.areaM2!));
    const segs = officials.flatMap((s) => s.segments ?? []), N = sum(segs), K = segs.length;
    return { ...base, cots, areaM2, density: (cots / areaM2) * 100, N, K, T: K ? N / K : undefined, level: levelOf(N, K, set),
      turbid: officials.some((s) => s.details !== undefined && s.details.visibilityM < 6),
      clarityUnverified: officials.some((s) => !Number.isFinite(s.details?.visibilityM)) };
  });
  const ranked = rows.filter((r) => r.density !== undefined).map((r) => r.density!);
  return rows.map((r) => (r.density === undefined ? r : { ...r, rank: percentileRank(r.density, ranked, set), place: 1 + ranked.filter((d) => d > r.density!).length }));
}
