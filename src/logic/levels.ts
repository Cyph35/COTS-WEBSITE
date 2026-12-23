// Infestation screening level and removal priority rank: manuscript Sections 2.2.3, 3.5.2 and 3.5.3, Tables 8, 14 and 14a.
// A threshold set is data: its unit, its named levels and their limits. The limits, the minimum sites and the period are
// settings; a level result keeps the name of the set it used.
import type { Survey } from "../data/seed";

// The key picks the colour and icon (levelStyle.tsx) by severity; the words are always the set's own label.
export type LevelKey = "none" | "no" | "potential" | "established" | "severe";
/** One level: values up to `upTo` (included, or excluded when `below`); the last level has no upper limit. */
export interface Level { key: LevelKey; label: string; upTo?: number; below?: boolean }
export type Unit = "tow" | "ha";
export interface ThresholdSet {
  id: "dumas2020" | "aims2024"; // the published set it is based on
  name: string; short: string; source: string; unit: Unit; // short: the published set, "AIMS (2024a)"
  levels: Level[]; // first is No COTS Observed (exactly 0), last has no upper limit
  minSites: number; // sites needed for a rank
  period: { from: string; to: string } | null; // comparison period (YYYY-MM-DD), set by SBPS-PAMO; null = all approved surveys up to today
}
// Fixed by the manuscript (Table 8), not settings: one tow segment is 2,000 m², and the range is a 95% interval.
export const TOW_M2 = 2000;
export const CONFIDENCE = 0.95;
/** Area of one unit: a value in the unit is count × m2 ÷ surveyed area. */
export const UNITS: Record<Unit, { m2: number; text: string; short: string }> = {
  tow: { m2: TOW_M2, text: "COTS per tow", short: "per tow" }, ha: { m2: 10000, text: "COTS per ha", short: "per ha" },
};

const NONE: Level = { key: "none", label: "No COTS Observed", upTo: 0 };
// Decision D5 (2026-12-23): AIMS (2024a) per tow is the system default, as in the manuscript; Dumas et al. (2020) per ha stays selectable.
// "below 15", "15 to 100", "above 100": 15 itself is Potential, 100 itself is still Potential.
export const DUMAS_2020: ThresholdSet = {
  id: "dumas2020", name: "Dumas et al. (2020)", short: "Dumas et al. (2020)", unit: "ha", minSites: 5, period: null,
  source: "Dumas, P., et al. (2020). Citizen science, a promising tool for detecting and monitoring outbreaks of the crown-of-thorns starfish Acanthaster spp. Scientific Reports, 10, Article 291.",
  levels: [NONE, { key: "no", label: "Non-outbreak", upTo: 15, below: true }, { key: "potential", label: "Potential outbreak", upTo: 100 },
    { key: "severe", label: "Confirmed outbreak" }],
};
// AIMS (2024a): above 0 to 0.1, above 0.1 to 0.22, above 0.22 to 1, above 1 COTS per tow. Named as in manuscript 1.4 and 3.5.3.
export const AIMS_2024: ThresholdSet = {
  id: "aims2024", name: "AIMS (2024a): system default threshold set", short: "AIMS (2024a)", unit: "tow", minSites: 5, period: null,
  source: "Australian Institute of Marine Science. (2024a). Annual summary report of the Great Barrier Reef coral reef condition 2023–2024.",
  levels: [NONE, { key: "no", label: "No Outbreak", upTo: 0.1 }, { key: "potential", label: "Potential Outbreak", upTo: 0.22 },
    { key: "established", label: "Established Outbreak", upTo: 1 }, { key: "severe", label: "Severe Outbreak" }],
};
export const SETS = { dumas2020: DUMAS_2020, aims2024: AIMS_2024 };
export const DEFAULT_SET = AIMS_2024;

/** The editable limits: every upper limit after 0. */
export const limitsOf = (s: ThresholdSet) => s.levels.slice(1, -1).map((l) => l.upTo!);
export const withLimits = (s: ThresholdSet, limits: number[]): ThresholdSet =>
  ({ ...s, levels: s.levels.map((l, i) => (i > 0 && i < s.levels.length - 1 ? { ...l, upTo: limits[i - 1] } : l)) });

/** A saved set, read back from the published set it names, so stored labels or units can never drift. Settings saved before
 * the sets had an id (name, three per-tow limits) load as AIMS with their limits; anything else unreadable is the default. */
export function loadSet(raw: unknown): ThresholdSet {
  const r = (raw ?? {}) as Partial<ThresholdSet> & { limits?: number[] };
  const base = r.id ? SETS[r.id] : Array.isArray(r.limits) ? AIMS_2024 : undefined;
  if (!base) return DEFAULT_SET;
  const limits = Array.isArray(r.limits) ? r.limits : r.levels ? limitsOf(r as ThresholdSet) : limitsOf(base);
  // A name the published set had before always held its published values (validateSet), so it reads as today's name.
  const old = namesOf(base).includes(r.name ?? "");
  const s = withLimits({ ...base, name: old ? base.name : r.name ?? base.name, minSites: r.minSites ?? base.minSites, period: r.period ?? null }, limits);
  return Object.keys(validateSet(s)).length ? base : s;
}

// The published set's own names, today's and earlier ones; a set with changed values may use none of them.
const namesOf = (b: ThresholdSet) => [b.name, b.short, ...(b.id === "aims2024" ? ["AIMS (2024)", "AIMS (2024): system default threshold set"] : [])];

/** Manuscript Table 31 rules. A set whose values differ from its published set needs its own name, so results under different sets are never mixed. */
export function validateSet(s: ThresholdSet): Partial<Record<"name" | "limits" | "minSites" | "period", string>> {
  const e: Partial<Record<"name" | "limits" | "minSites" | "period", string>> = {};
  const base = SETS[s.id], lim = limitsOf(s), pos = (x: number) => Number.isFinite(x) && x > 0;
  const same = limitsOf(base).every((x, i) => x === lim[i]) && s.minSites === base.minSites;
  if (!s.name.trim()) e.name = "Enter a name for this threshold set.";
  else if (namesOf(base).includes(s.name.trim()) && !same) e.name = "Changed values need a new name, so results under different sets are not mixed.";
  if (lim.length !== limitsOf(base).length || !lim.every(pos) || !lim.every((x, i) => i === 0 || lim[i - 1] < x)) e.limits = "Limits must be positive and increasing.";
  if (!Number.isInteger(s.minSites) || s.minSites < 5) e.minSites = "Must be a whole number, at least 5.";
  if (s.period && !(s.period.from && s.period.to && s.period.from < s.period.to)) e.period = "The period must start before it ends.";
  return e;
}

/** Level of one value in the set's unit: the first level whose upper limit holds it. 0 is No COTS Observed. */
export function levelOf(value: number, set = DEFAULT_SET): LevelKey {
  return (set.levels.find((l) => l.upTo === undefined || (l.below ? value < l.upTo : value <= l.upTo)) ?? set.levels.at(-1)!).key;
}
export const labelOf = (key: LevelKey, set = DEFAULT_SET) => set.levels.find((l) => l.key === key)?.label ?? key;
/** "Non-outbreak: above 0 to below 15", one line per level after 0, in the set's own comparison words. */
export const bandsText = (set: ThresholdSet) => set.levels.slice(1).map((l, i) => {
  const p = set.levels[i], from = p.below ? `from ${p.upTo}` : `above ${p.upTo}`;
  return `${l.label}: ${l.upTo === undefined ? from : `${from} to ${l.below ? "below " : ""}${l.upTo}`}`;
});
/** The levels whose upper end puts a site in Needs attention: the top two of the set. */
export const attentionKeys = (set: ThresholdSet) => set.levels.slice(-2).map((l) => l.key);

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
  perTow: number; lower: number; upper: number; // T = N × 2,000 ÷ A and its limits, in COTS per tow, whatever the set's unit
  low: LevelKey; high: LevelKey; // the level of each limit, in the set's unit
  // Stored with the range so a saved report keeps its words; ranges saved before the sets had units have neither (AIMS, per tow).
  unit?: Unit; label?: string;
}

/** Estimated level range (3.5.3 rule 2): the 95% interval of N, scaled to the set's unit over the whole area. No minimum area. */
export function levelRange(N: number, areaM2: number, set = DEFAULT_SET): LevelRange {
  const [countLow, countHigh] = poissonInterval(N), k = TOW_M2 / areaM2, u = UNITS[set.unit].m2 / areaM2;
  const low = levelOf(countLow * u, set), high = levelOf(countHigh * u, set);
  const label = low === high ? labelOf(low, set) : `${labelOf(low, set)} to ${labelOf(high, set)}`;
  return { N, areaM2, countLow, countHigh, perTow: N * k, lower: countLow * k, upper: countHigh * k, low, high, unit: set.unit, label };
}

/** Rule 4: the Unreviewed range of one tier A survey from its automated count and area; never stored as the site's level. */
export function provisionalRange(survey: Survey, set = DEFAULT_SET): LevelRange | null {
  return survey.tier === "A" && survey.areaM2 ? levelRange(survey.cots, survey.areaM2, set) : null;
}

/** Apparent density per hectare with the 95% interval of the count (3.5.2). */
export const perHectare = (r: LevelRange): [number, number, number] => [r.N, r.countLow, r.countHigh].map((x) => (x / r.areaM2) * 10000) as [number, number, number];
/** Value and 95% limits in the range's own unit. */
export const inUnit = (r: LevelRange): [number, number, number] => (r.unit === "ha" ? perHectare(r) : [r.perTow, r.lower, r.upper]);
/** Short number for limits: 0.51, 0.024, 20.0, 111. */
export const sig = (x: number) => (x === 0 ? "0" : x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x >= 0.1 ? x.toFixed(2) : x.toPrecision(2));

/** Percentile rank P = (B + 0.5E) / n x 100; E counts the site itself. null when fewer sites than the minimum. */
export function percentileRank(value: number, all: number[], set = DEFAULT_SET): number | null {
  if (all.length < set.minSites) return null;
  const B = all.filter((v) => v < value).length, E = all.filter((v) => v === value).length;
  return ((B + 0.5 * E) / all.length) * 100;
}
