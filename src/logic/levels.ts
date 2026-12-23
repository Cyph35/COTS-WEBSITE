// Infestation screening level and removal priority rank: manuscript Sections 3.5.2 and 3.5.3, Tables 8, 14 and 14a.
// The limits, the minimum sites and the period are settings; a level result keeps the name of the set it used.
import type { Survey } from "../data/seed";

export interface ThresholdSet {
  name: string;
  limits: [number, number, number]; // COTS per tow: upper limits of No Outbreak, Potential and Established
  minSites: number; // sites needed for a rank
  period: { from: string; to: string } | null; // comparison period (YYYY-MM-DD), set by SBPS-PAMO; null = all approved surveys up to today
  // Legacy keys of settings saved before the revised manuscript; read and ignored. Drop once store.ts no longer prints them.
  segmentM2?: number; minAreaM2?: number;
}
export const AIMS_2024: ThresholdSet = { name: "AIMS (2024): system default threshold set", limits: [0.1, 0.22, 1], minSites: 5, period: null };
// Fixed by the manuscript (Table 8), not settings: one tow segment is 2,000 m², and the range is a 95% interval.
export const TOW_M2 = 2000;
export const CONFIDENCE = 0.95;

/** Manuscript Table 31 rules. A set whose values differ from the default needs its own name, so results under different sets are never mixed. */
export function validateSet(s: ThresholdSet): Partial<Record<"name" | "limits" | "minSites" | "period", string>> {
  const e: Partial<Record<"name" | "limits" | "minSites" | "period", string>> = {};
  const [a, b, c] = s.limits, pos = (x: number) => Number.isFinite(x) && x > 0;
  const same = s.limits.every((x, i) => x === AIMS_2024.limits[i]) && s.minSites === AIMS_2024.minSites;
  if (!s.name.trim()) e.name = "Enter a name for this threshold set.";
  else if (s.name.trim() === AIMS_2024.name && !same) e.name = "Changed values need a new name, so results under different sets are not mixed.";
  if (![a, b, c].every(pos) || !(a < b && b < c)) e.limits = "Limits must be positive and increasing.";
  if (!Number.isInteger(s.minSites) || s.minSites < 5) e.minSites = "Must be a whole number, at least 5.";
  if (s.period && !(s.period.from && s.period.to && s.period.from < s.period.to)) e.period = "The period must start before it ends.";
  return e;
}

export type LevelKey = "none" | "no" | "potential" | "established" | "severe";

/** Level of one value in COTS per tow. Bands exclude the lower limit and include the upper one; 0 is No COTS Observed. */
export function levelOf(perTow: number, set = AIMS_2024): LevelKey {
  const [a, b, c] = set.limits;
  return perTow <= 0 ? "none" : perTow <= a ? "no" : perTow <= b ? "potential" : perTow <= c ? "established" : "severe";
}

// P(X <= k) for X ~ Poisson(lam), summed in log space so large counts and areas neither overflow nor underflow.
function poissonCdf(k: number, lam: number): number {
  if (lam <= 0) return 1;
  const t: number[] = [];
  for (let i = 0, lf = 0; i <= k; i++) { if (i) lf += Math.log(i); t.push(-lam + i * Math.log(lam) - lf); }
  const m = t.reduce((x, y) => Math.max(x, y), -Infinity);
  return Math.min(1, Math.exp(m + Math.log(t.reduce((s, x) => s + Math.exp(x - m), 0))));
}
// The CDF falls as lam grows, so bisection finds the lam where it crosses p.
function solve(k: number, p: number, hi: number): number {
  let lo = 0;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (poissonCdf(k, mid) > p) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** Exact (Garwood) interval of a Poisson count N: lower = chi²(α/2, 2N)/2 (0 when N = 0), upper = chi²(1 − α/2, 2N + 2)/2. */
export function poissonInterval(N: number, confidence = CONFIDENCE): [number, number] {
  const a = (1 - confidence) / 2, hi = 2 * N + 50;
  return [N === 0 ? 0 : solve(N - 1, 1 - a, hi), solve(N, a, hi)];
}

export interface LevelRange {
  N: number; areaM2: number; // pooled count and valid surveyed area
  countLow: number; countHigh: number; // 95% interval of the count
  perTow: number; lower: number; upper: number; // T = N × 2,000 ÷ A and its limits, in COTS per tow
  low: LevelKey; high: LevelKey; // the level of each limit
}

/** Estimated level range (3.5.3 rule 2): the 95% interval of N, scaled to COTS per tow over the whole area. No minimum area. */
export function levelRange(N: number, areaM2: number, set = AIMS_2024): LevelRange {
  const [countLow, countHigh] = poissonInterval(N), k = TOW_M2 / areaM2;
  const lower = countLow * k, upper = countHigh * k;
  return { N, areaM2, countLow, countHigh, perTow: N * k, lower, upper, low: levelOf(lower, set), high: levelOf(upper, set) };
}

/** Rule 4: the Unreviewed range of one tier A survey from its automated count and area; never stored as the site's level. */
export function provisionalRange(survey: Survey, set = AIMS_2024): LevelRange | null {
  return survey.tier === "A" && survey.areaM2 ? levelRange(survey.cots, survey.areaM2, set) : null;
}

/** Apparent density per hectare with the 95% interval of the count (3.5.2). */
export const perHectare = (r: LevelRange): [number, number, number] => [r.N, r.countLow, r.countHigh].map((x) => (x / r.areaM2) * 10000) as [number, number, number];
/** Short number for limits: 0.51, 0.024, 20.0, 111. */
export const sig = (x: number) => (x === 0 ? "0" : x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x >= 0.1 ? x.toFixed(2) : x.toPrecision(2));

/** Percentile rank P = (B + 0.5E) / n x 100; E counts the site itself. null when fewer sites than the minimum. */
export function percentileRank(value: number, all: number[], set = AIMS_2024): number | null {
  if (all.length < set.minSites) return null;
  const B = all.filter((v) => v < value).length, E = all.filter((v) => v === value).length;
  return ((B + 0.5 * E) / all.length) * 100;
}
