// Thresholds: Dumas et al. 2020, 15 and 100 per ha = 0.15 and 1.00 per 100 m2 (team conversion, ADR pending).
export type LevelKey = "none" | "non" | "potential" | "confirmed";
export const MIN_AREA_M2 = 2000;
export const MIN_SITES_FOR_RANK = 5;

export function levelOf(densityPer100m2: number, areaM2: number): LevelKey | "too_small" {
  if (areaM2 < MIN_AREA_M2) return "too_small";
  if (densityPer100m2 <= 0) return "none";
  if (densityPer100m2 < 0.15) return "non";
  if (densityPer100m2 <= 1.0) return "potential";
  return "confirmed";
}

/** Percentile rank of value among all (share of sites with a lower density). null if fewer than 5 sites. */
export function percentileRank(value: number, all: number[]): number | null {
  if (all.length < MIN_SITES_FOR_RANK) return null;
  return Math.round((all.filter((v) => v < value).length / all.length) * 100);
}
