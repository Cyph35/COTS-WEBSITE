import { FILMED, type PositionSource } from "../data/seed";
import { parsePoints } from "./areas";

export interface UploadForm {
  areaId: string; sourceKind: string; reporter: string; date: string; startTime: string; filmedMethod: string; depth: string; secchi: string; visibility: string; depthMin: string; depthMax: string;
  sections: string; crew: string; presetId: string; positionSource: PositionSource; pathLength: string; videoCount: number; gpxOk: boolean;
  cameraModel: string; startPoint: string; endPoint: string; note: string;
}
export type UploadErrors = Partial<Record<keyof UploadForm, string>>;
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

/** "5.86, 124.98" as [lat, lng]; null when it is not one valid point. */
export function parsePoint(s: string): [number, number] | null {
  const p = parsePoints(s);
  return p?.length === 1 && Math.abs(p[0][0]) <= 90 && Math.abs(p[0][1]) <= 180 ? p[0] : null;
}

// Manuscript Table 12 and Table 31 "New survey record": area, how filmed, depth, date and start time are required; Secchi depth,
// visibility, depths and a declared path length must be positive. Everything else is optional; a value that is entered is still checked.
// A depth or point outside the area is not refused here: the store flags it for the analyst (FR-24).
export function validateUpload(f: UploadForm, today: string): UploadErrors {
  const e: UploadErrors = {};
  const skip = (v: string) => !v.trim();
  const pos = (v: string) => num(v) > 0 && num(v) <= 60;
  if (!f.areaId) e.areaId = "Choose the survey area.";
  if (!f.date) e.date = "Enter the survey date."; else if (f.date > today) e.date = "The survey date cannot be in the future.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.startTime)) e.startTime = "Enter the time the recording started.";
  if (!Object.hasOwn(FILMED, f.filmedMethod)) e.filmedMethod = "Choose how the video was filmed.";
  if (!pos(f.depth)) e.depth = "Enter the depth in metres, above 0 and at most 60.";
  if (!skip(f.secchi) && !pos(f.secchi)) e.secchi = "Enter the Secchi depth in metres, above 0 and at most 60.";
  if (!skip(f.visibility) && !pos(f.visibility)) e.visibility = "Enter the horizontal visibility in metres, above 0 and at most 60.";
  if (skip(f.depthMin) !== skip(f.depthMax)) e[skip(f.depthMin) ? "depthMin" : "depthMax"] = "Enter both ends of the reef depth range, or neither.";
  else if (!skip(f.depthMin)) {
    if (!pos(f.depthMin)) e.depthMin = "Enter the shallowest depth in metres, above 0.";
    if (!pos(f.depthMax)) e.depthMax = "Enter the deepest depth in metres, above 0.";
    else if (num(f.depthMax) < num(f.depthMin)) e.depthMax = "Deepest depth must not be less than the shallowest.";
  }
  if (!skip(f.sections) && (!Number.isInteger(num(f.sections)) || num(f.sections) < 1)) e.sections = "Enter a whole number of sections, 1 or more.";
  if (!skip(f.crew) && f.crew.split(",").every((c) => !c.trim())) e.crew = "Enter at least one crew member.";
  if (f.sourceKind !== "sbps" && !f.reporter.trim()) e.reporter = "Enter who reported the video.";
  if (f.videoCount < 1) e.videoCount = "Choose at least one video.";
  if (f.positionSource === "gpx" && !f.gpxOk) e.positionSource = "Choose a readable GPX file, or pick another option.";
  if (f.positionSource === "length" && !(num(f.pathLength) > 0)) e.pathLength = "Enter the path length in metres.";
  for (const k of ["startPoint", "endPoint"] as const) if (!skip(f[k]) && !parsePoint(f[k])) e[k] = "Enter latitude, longitude, for example 5.86, 124.98.";
  if (f.cameraModel.length > 60) e.cameraModel = "Use at most 60 characters.";
  if (f.note.length > 300) e.note = "Use at most 300 characters.";
  return e;
}
