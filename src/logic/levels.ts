// Infestation screening level and removal priority rank: manuscript Sections 3.5.2 and 3.5.3, Table 14.
// Every number is a setting (Settings page later); a level result keeps the name of the set it used.
export interface ThresholdSet {
  name: string;
  limits: [number, number, number]; // COTS per tow: upper limits of No Outbreak, Potential and Established
  segmentM2: number; // one tow segment = 20 sections of 100 m2
  minAreaM2: number; // complete segments needed before a level is shown
  minSites: number; // sites needed for a rank
  period: { from: string; to: string } | null; // comparison period (YYYY-MM-DD), set by SBPS-PAMO; null = all approved surveys up to today
}
export const AIMS_2024: ThresholdSet = { name: "AIMS (2024): system default threshold set", limits: [0.1, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 5, period: null };

/** Manuscript Table 31 rules. A set whose values differ from the default needs its own name, so results under different sets are never mixed. */
export function validateSet(s: ThresholdSet): Partial<Record<keyof ThresholdSet, string>> {
  const e: Partial<Record<keyof ThresholdSet, string>> = {};
  const [a, b, c] = s.limits, pos = (x: number) => Number.isFinite(x) && x > 0;
  if (!s.name.trim()) e.name = "Enter a name for this threshold set.";
  else if (s.name.trim() === AIMS_2024.name && JSON.stringify({ ...s, period: null }) !== JSON.stringify(AIMS_2024)) e.name = "Changed values need a new name, so results under different sets are not mixed.";
  if (![a, b, c].every(pos) || !(a < b && b < c)) e.limits = "Limits must be positive and increasing.";
  if (!pos(s.segmentM2)) e.segmentM2 = "Must be a positive number.";
  if (!pos(s.minAreaM2)) e.minAreaM2 = "Must be a positive number.";
  if (!Number.isInteger(s.minSites) || s.minSites < 5) e.minSites = "Must be a whole number, at least 5.";
  if (s.period && !(s.period.from && s.period.to && s.period.from < s.period.to)) e.period = "The period must start before it ends.";
  return e;
}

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
