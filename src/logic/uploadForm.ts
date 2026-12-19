import { FILMED, type PositionSource } from "../data/seed";

export interface UploadForm {
  areaId: string; sourceKind: string; reporter: string; date: string; startTime: string; filmedMethod: string; secchi: string; visibility: string; depthMin: string; depthMax: string;
  sections: string; crew: string; presetId: string; positionSource: PositionSource; pathLength: string; videoCount: number; gpxOk: boolean;
}
export type UploadErrors = Partial<Record<keyof UploadForm, string>>;
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));

// Manuscript Table 12: Secchi, visibility, sections and crew are optional; a value that is entered is still checked.
export function validateUpload(f: UploadForm, today: string): UploadErrors {
  const e: UploadErrors = {};
  const skip = (v: string) => !v.trim();
  if (!f.areaId) e.areaId = "Choose the survey area.";
  if (!f.date) e.date = "Enter the survey date."; else if (f.date > today) e.date = "The survey date cannot be in the future.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.startTime)) e.startTime = "Enter the time the recording started.";
  if (!Object.hasOwn(FILMED, f.filmedMethod)) e.filmedMethod = "Choose how the video was filmed.";
  if (!skip(f.secchi) && !(num(f.secchi) >= 0 && num(f.secchi) <= 60)) e.secchi = "Enter the Secchi depth in metres (0 to 60).";
  if (!skip(f.visibility) && !(num(f.visibility) >= 0 && num(f.visibility) <= 60)) e.visibility = "Enter the horizontal visibility in metres (0 to 60).";
  if (!(num(f.depthMin) >= 0)) e.depthMin = "Enter the shallowest depth in metres.";
  if (!(num(f.depthMax) >= 0)) e.depthMax = "Enter the deepest depth in metres.";
  else if (num(f.depthMax) < num(f.depthMin)) e.depthMax = "Deepest depth must not be less than the shallowest.";
  if (!skip(f.sections) && (!Number.isInteger(num(f.sections)) || num(f.sections) < 1)) e.sections = "Enter a whole number of sections, 1 or more.";
  if (!skip(f.crew) && f.crew.split(",").every((c) => !c.trim())) e.crew = "Enter at least one crew member.";
  if (f.sourceKind !== "sbps" && !f.reporter.trim()) e.reporter = "Enter who reported the video.";
  if (f.videoCount < 1) e.videoCount = "Choose at least one video.";
  if (f.positionSource === "gpx" && !f.gpxOk) e.positionSource = "Choose a readable GPX file, or pick another option.";
  if (f.positionSource === "length" && !(num(f.pathLength) > 0)) e.pathLength = "Enter the path length in metres.";
  return e;
}
