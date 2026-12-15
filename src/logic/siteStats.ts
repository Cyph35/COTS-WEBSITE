import type { Area, Survey } from "../data/seed";
import { levelOf, percentileRank, type LevelKey } from "./levels";

export interface AreaStat {
  area: Area; official?: Survey; density?: number; level?: LevelKey | "too_small"; rank: number | null;
  estimate?: Survey; countsOnly?: Survey; lastDate?: string; surveys: number;
}
const newest = (a: Survey[]) => [...a].sort((x, y) => y.date.localeCompare(x.date))[0];
const per100 = (s: Survey) => (s.cots / (s.areaM2 as number)) * 100;

/** Levels and rank come only from Official tier A surveys. Tier B is shown as an estimate, tier C as counts only; neither is ranked. */
export function areaStats(areas: Area[], surveys: Survey[]): AreaStat[] {
  const rows = areas.map((area): AreaStat => {
    const mine = surveys.filter((s) => s.areaId === area.id && s.status !== "Rejected");
    const official = newest(mine.filter((s) => s.tier === "A" && s.status === "Official"));
    const density = official && per100(official);
    return { area, official, density, rank: null, surveys: mine.length, lastDate: newest(mine)?.date,
      level: official && levelOf(density as number, official.areaM2 as number),
      estimate: newest(mine.filter((s) => s.tier === "B" && s.status === "Approved")),
      countsOnly: newest(mine.filter((s) => s.tier === "C" && s.status === "Approved")) };
  });
  const ranked = rows.filter((r) => r.density !== undefined && r.level !== "too_small").map((r) => r.density as number);
  return rows.map((r) => ({ ...r, rank: r.density !== undefined && r.level !== "too_small" ? percentileRank(r.density, ranked) : null }));
}
export const density100 = per100;
