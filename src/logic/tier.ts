import type { Area, SourceKind, Tier } from "../data/seed";
import { insidePolygon } from "./areas";
import { meanSpeed, MAX_SPEED_MS } from "./gpx";

export interface TierInput { hasGpx: boolean; hasPreset: boolean; pathLengthM?: number; source: SourceKind; untrained?: boolean; filmedMethod?: string }
// flag: set when a report that has a path is kept at tier C (Table 31, Tier B report: "downgraded to tier C and flagged").
export interface TierResult { tier: Tier; reasons: string[]; raise?: string; flag?: string }

// 3.4.3: "A minimum path length of 100 m is proposed, a figure that has not been tested and that stays fixed in the program until testing shows otherwise."
export const MIN_PATH_M = 100;
// D6 and 3.4.3: tier A is filmed at a height preset with a GPX track "whether the camera is towed by a boat or carried by a diver or snorkeler".
const TIER_A_METHODS = ["tow", "snorkel", "scuba"];

/** Tier at upload (3.4.3, FR-21): A = trained account, GPX track and height preset; B = trained account and a path of at least
 * MIN_PATH_M from a GPX track, a declared length or two points; every other report is C. PAMO and analyst accounts are trained;
 * a volunteer is trained only when an administrator marks the account. Tier B can later fall to C if tracking is lost. */
export function expectedTier(i: TierInput): TierResult {
  const L = i.pathLengthM && i.pathLengthM > 0 ? i.pathLengthM : undefined;
  if (i.untrained || i.source === "public") {
    const reasons = [i.untrained ? "Your account is not marked as trained, so your reports are counts only" : "Reports from untrained volunteers and the public are counts only"];
    return { tier: "C", reasons, raise: i.untrained ? "Ask SBPS to mark your account as trained." : "Ask SBPS to upload it from a trained account.",
      ...(L ? { flag: "Not from a trained account: kept at tier C" } : {}) };
  }
  const methodOk = !i.filmedMethod || TIER_A_METHODS.includes(i.filmedMethod); // nothing chosen yet: show the best case
  if (i.hasGpx && i.hasPreset && methodOk) return { tier: "A", reasons: ["GPX track given", "Height preset (tape calibration) chosen"] };
  const why = !methodOk ? "Not filmed by boat tow, snorkel or scuba" : "No height preset and GPX track together";
  if (L && L >= MIN_PATH_M)
    return { tier: "B", reasons: [i.hasGpx ? "GPX track given" : "Path length known", `${why}, so the area is unknown: count and path length only`],
      raise: !methodOk ? "Only a tow, snorkel or scuba video with a height preset and a GPX track gives a density." : "Choose a height preset and upload the GPX track for a density." };
  if (L) {
    const flag = `Path of ${Math.round(L)} m is shorter than the ${MIN_PATH_M} m minimum for tier B: kept at tier C`;
    return { tier: "C", reasons: [flag], raise: `Survey a path of at least ${MIN_PATH_M} m.`, flag };
  }
  return { tier: "C", reasons: ["No GPX track and no known path length"], raise: "Add a GPX track, the path length, or start and end points to record where the count was made." };
}

type Checked = { depthM?: number; startPoint?: [number, number]; endPoint?: [number, number]; gpx?: { distanceM: number; start?: string; end?: string } };
/** Automatic checks (3.4.3, FR-24, Table 31 "Report position and depth": "The report is flagged for the analyst"). Never refuses. */
export function uploadFlags(d: Checked, area?: Pick<Area, "depthMin" | "depthMax" | "polygon">): string[] {
  const f: string[] = [];
  if (area && d.depthM !== undefined && (d.depthM < area.depthMin || d.depthM > area.depthMax))
    f.push(`Depth of ${d.depthM} m is outside the area's depth range (${area.depthMin} to ${area.depthMax} m)`);
  for (const [name, p] of [["Start", d.startPoint], ["End", d.endPoint]] as const)
    if (p && area?.polygon && !insidePolygon(p, area.polygon)) f.push(`${name} point lies outside the area polygon`);
  const v = d.gpx && meanSpeed(d.gpx);
  if (v && v > MAX_SPEED_MS) f.push("Mean speed along the GPX track is above the 4-knot maximum");
  return f;
}
