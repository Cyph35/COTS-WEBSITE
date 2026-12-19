import type { SourceKind, Tier } from "../data/seed";

export interface TierInput { hasGpx: boolean; hasPreset: boolean; pathLengthM?: number; source: SourceKind; untrained?: boolean; filmedMethod?: string }
export interface TierResult { tier: Tier; reasons: string[]; raise?: string }

/** Tier at upload time. Tier B can later fall back to C if tracking is lost or the implied camera height is implausible. */
export function expectedTier(i: TierInput): TierResult {
  if (i.untrained) return { tier: "C", reasons: ["Your account is not marked as trained, so your reports are counts only"], raise: "Ask SBPS to mark your account as trained." };
  const trusted = i.source !== "public";
  const L = i.pathLengthM && i.pathLengthM > 0 ? i.pathLengthM : undefined;
  const towed = !i.filmedMethod || i.filmedMethod === "tow"; // nothing chosen yet: show the best case
  if (i.hasGpx && i.hasPreset && towed)
    return { tier: "A", reasons: ["GPX track given", "Height preset (tape calibration) chosen"] };
  if (L && trusted) {
    const reasons = [i.hasGpx ? "GPX track given" : "Path length known", `${towed ? "No height preset" : "Not filmed by boat tow"}, so the area is unknown: count and path length only`];
    return { tier: "B", reasons, raise: !towed ? "Only a towed video with a height preset and a GPX track gives an official density." : "Choose a height preset and upload the GPX track for an official density." };
  }
  const why = !trusted && L ? "Reports from other volunteers and the public are accepted as counts only" : "No GPX track and no known path length";
  return { tier: "C", reasons: [why], raise: trusted ? "Add a GPX track or the path length to record where the count was made." : "Ask SBPS to upload it with a GPX track or a known path length." };
}
