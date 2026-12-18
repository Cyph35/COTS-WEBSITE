// Infestation screening level and removal priority rank: manuscript Sections 3.5.2 and 3.5.3, Table 14.
// Every number is a setting (Settings page later); a level result keeps the name of the set it used.
export interface ThresholdSet {
  name: string;
  limits: [number, number, number]; // COTS per tow: upper limits of No Outbreak, Potential and Established
  segmentM2: number; // one tow segment = 20 sections of 100 m2
  minAreaM2: number; // complete segments needed before a level is shown
  minSites: number; // sites needed for a rank
  periodDays: number | null; // comparison period, set by SBPS-PAMO; null = all approved surveys
}
export const AIMS_2024: ThresholdSet = { name: "AIMS 2024", limits: [0.1, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 5, periodDays: null };

export type LevelKey = "none" | "no" | "potential" | "established" | "severe";
export type LevelResult = LevelKey | "density_only";

/** T = N / K, the mean COTS per complete tow segment. Bands exclude the lower limit and include the upper one. */
export function levelOf(N: number, K: number, set = AIMS_2024): LevelResult {
  if (K * set.segmentM2 < set.minAreaM2) return "density_only";
  const T = N / K, [a, b, c] = set.limits;
  return T <= 0 ? "none" : T <= a ? "no" : T <= b ? "potential" : T <= c ? "established" : "severe";
}

/** Percentile rank P = (B + 0.5E) / n x 100; E counts the site itself. null when fewer sites than the minimum. */
export function percentileRank(value: number, all: number[], set = AIMS_2024): number | null {
  if (all.length < set.minSites) return null;
  const B = all.filter((v) => v < value).length, E = all.filter((v) => v === value).length;
  return ((B + 0.5 * E) / all.length) * 100;
}
