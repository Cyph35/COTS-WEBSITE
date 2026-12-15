import type { SourceKind, Tier } from "../data/seed";

export interface TierInput { hasGpx: boolean; hasPreset: boolean; pathLengthM?: number; source: SourceKind }
export interface TierResult { tier: Tier; reasons: string[]; raise?: string }
export const MIN_PATH_M = 100; // shortcut: planning figure, not yet tested in the field; confirm with the known-length tow test.

/** Tier at upload time. Tier B can later fall back to C if tracking is lost or the implied camera height is implausible. */
export function expectedTier(i: TierInput): TierResult {
  const trusted = i.source !== "public";
  const L = i.pathLengthM && i.pathLengthM > 0 ? i.pathLengthM : undefined;
  if (i.hasGpx && i.hasPreset)
    return { tier: "A", reasons: ["GPX track given", "Height preset (tape calibration) chosen"] };
  if (L && trusted) {
    const reasons = [i.hasGpx ? "GPX track given" : "Path length known", "No height preset, so the area is estimated from the path length"];
    if (L < MIN_PATH_M) reasons.push(`Path is under ${MIN_PATH_M} m, so the estimate will be wide`);
    return { tier: "B", reasons, raise: "Choose a height preset and upload the GPX track for an official density." };
  }
  const why = !trusted && L ? "Reports from other volunteers and the public are accepted as counts only" : "No GPX track and no known path length";
  return { tier: "C", reasons: [why], raise: trusted ? "Add a GPX track or the path length to get a density estimate." : "Ask SBPS to upload it with a GPX track or a known path length." };
}
