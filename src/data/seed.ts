import type { Frame } from "../logic/draft";
// DEMO DATA ONLY. Step 2 seed (accounts). The full 21-table seed comes in a later step.
export type Role = "volunteer" | "analyst" | "pamo" | "admin";
export type AccountStatus = "pending" | "approved" | "rejected" | "deactivated";
export interface User {
  id: string; username: string; passHash: string; name: string; email: string;
  role: Role; org: string; location: string; status: AccountStatus; trained: boolean; createdAt: string;
  mustChange?: boolean; // set for staff accounts made with a temporary password
}
/** Plain demo logins, shown only for the "tap to fill" buttons. Real accounts never appear here. */
export const DEMO_LOGINS = [
  { username: "pamo1", password: "pamo-pass", label: "PAMO" },
  { username: "analyst1", password: "analyst-pass", label: "Analyst" },
  { username: "analyst2", password: "analyst-pass", label: "Analyst 2" },
  { username: "admin1", password: "admin-pass", label: "Admin" },
  { username: "volunteer1", password: "vol-pass", label: "Volunteer" },
];
type Seed = Omit<User, "passHash" | "id"> & { password: string };
export const SEED_USERS: Seed[] = [
  { username: "pamo1", password: "pamo-pass", name: "PAMO Officer (demo)", email: "pamo@example.org", role: "pamo", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "analyst1", password: "analyst-pass", name: "Analyst (demo)", email: "analyst@example.org", role: "analyst", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "analyst2", password: "analyst-pass", name: "Second Analyst (demo)", email: "analyst2@example.org", role: "analyst", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "admin1", password: "admin-pass", name: "Administrator (demo)", email: "admin@example.org", role: "admin", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "volunteer1", password: "vol-pass", name: "Volunteer Diver (demo)", email: "diver@example.org", role: "volunteer", org: "Local dive club", location: "Maasim", status: "approved", trained: true, createdAt: "2026-10-12" },
  { username: "maria.santos", password: "demo-pass", name: "Maria Santos (demo)", email: "maria@example.org", role: "volunteer", org: "Coastal youth group", location: "Glan", status: "pending", trained: false, createdAt: "2026-12-07" },
  { username: "reefwatch.kiamba", password: "demo-pass", name: "Reef Watch Kiamba (demo)", email: "rw@example.org", role: "volunteer", org: "Reef Watch", location: "Kiamba", status: "pending", trained: false, createdAt: "2026-12-08" },
];
export interface Area { id: string; name: string; municipality: string; lat: number; lng: number; depthMin: number; depthMax: number; status: "open" | "closed" | "unpublished"; note: string;
  polygon?: [number, number][]; announcement?: string; opens?: string; closes?: string }
// Demo positions sit in the water 1 to 2 km off each municipality's coast, inside the seascape; they are not real survey sites.
export const AREAS: Area[] = [
  { id: "a1", name: "Site A (demo)", municipality: "Maasim", lat: 5.86, lng: 124.98, depthMin: 3, depthMax: 12, status: "open", note: "Fringing reef, sandy slope", polygon: [[5.864, 124.974], [5.864, 124.986], [5.856, 124.986], [5.856, 124.974]] },
  { id: "a2", name: "Site B (demo)", municipality: "Maitum", lat: 6.03, lng: 124.49, depthMin: 4, depthMax: 15, status: "open", note: "Patch reefs", polygon: [[6.034, 124.484], [6.034, 124.496], [6.026, 124.496], [6.026, 124.484]] },
  { id: "a3", name: "Site C (demo)", municipality: "Kiamba", lat: 5.97, lng: 124.62, depthMin: 2, depthMax: 9, status: "open", note: "Reef flat", polygon: [[5.974, 124.614], [5.974, 124.626], [5.966, 124.626], [5.966, 124.614]] },
  { id: "a4", name: "Site D (demo)", municipality: "Glan", lat: 5.84, lng: 125.17, depthMin: 5, depthMax: 18, status: "open", note: "Wall and slope", polygon: [[5.844, 125.164], [5.844, 125.176], [5.836, 125.176], [5.836, 125.164]] },
  { id: "a5", name: "Site E (demo)", municipality: "Alabel", lat: 6.08, lng: 125.24, depthMin: 3, depthMax: 10, status: "open", note: "Seagrass edge", polygon: [[6.084, 125.234], [6.084, 125.246], [6.076, 125.246], [6.076, 125.234]] },
  { id: "a6", name: "Site F (demo)", municipality: "Malapatan", lat: 5.95, lng: 125.26, depthMin: 3, depthMax: 8, status: "closed", note: "Small patch, closed", polygon: [[5.954, 125.254], [5.954, 125.266], [5.946, 125.266], [5.946, 125.254]] },
];
export type Tier = "A" | "B" | "C";
export type SurveyStatus = "Created" | "Uploaded" | "Processing" | "Failed" | "Pending Review" | "Editing" | "Approved" | "Official" | "Rejected";
export type SourceKind = "sbps" | "trained_volunteer" | "public";
export type PositionSource = "gpx" | "length" | "none";
export interface VideoInfo { name: string; sizeMb: number; durationS: number; width: number; height: number }
export interface GpxInfo { name: string; points: number; distanceM: number; start?: string; end?: string }
export const FILMED = { tow: "Boat tow", snorkel: "Snorkel", scuba: "Scuba", other: "Other" } as const;
export type FilmedMethod = keyof typeof FILMED;
export interface SurveyDetails {
  startTime?: string; filmedMethod?: FilmedMethod; depthM?: number; // required on new uploads (Table 12); older rows lack them
  presetId?: string; preset?: HeightPreset; secchiM?: number; visibilityM?: number; depthMin?: number; depthMax?: number; plannedSections?: number; crew: string[];
  sourceKind: SourceKind; positionSource: PositionSource; pathLengthM?: number; videos: VideoInfo[]; gpx?: GpxInfo;
  pathSource?: PathSource; // where pathLengthM came from (FR-22)
  cameraModel?: string; startPoint?: [number, number]; endPoint?: [number, number]; note?: string; // optional (Table 12)
  flags?: string[]; // automatic checks at upload (3.4.3, Table 31): flagged for the analyst, never refused
}
export type PathSource = "gpx" | "length" | "points";
export const PATH_SOURCE: Record<PathSource, string> = { gpx: "GPX track", length: "Declared length", points: "Start and end points (straight line)" };
// swathRangeM: largest minus smallest of the repeated tape measurements. Section length is derived: 100 / swathM.
export interface HeightPreset { id: string; name: string; heightM: number; swathM: number; swathRangeM: number; laybackM: number; calibratedOn: string; active: boolean }
// Demo presets: the swath comes from filming a tape measure on the seabed once per camera height.
export const PRESETS: HeightPreset[] = [
  { id: "p1", name: "Tow height 1.5 m", heightM: 1.5, swathM: 2.0, swathRangeM: 0.1, laybackM: 6, calibratedOn: "2026-10-12", active: true },
  { id: "p2", name: "Tow height 2.0 m", heightM: 2, swathM: 2.8, swathRangeM: 0.2, laybackM: 6, calibratedOn: "2026-10-12", active: true },
];
export interface Survey {
  id: string; areaId: string; date: string; tier: Tier; status: SurveyStatus; cots: number;
  areaM2?: number; minutes: number; source: "sbps" | "volunteer" | "public"; reporter: string; details?: SurveyDetails;
  // Usernames, for the rule that an analyst never reviews a survey they uploaded or edited in Draft.
  uploadedBy?: string; editedBy?: string[];
  frames?: Frame[]; // Draft frames, saved once Draft is opened
  report?: { by: string; at: string; rows?: [string, string][] }; // PDF and CSV, generated at approval; tier A becomes Official
  review?: { by: string; at: string; decision: "Approved" | "Rejected"; remarks: string };
  failure?: { reason: string; at: string }; // status Failed: the error message of the failed processing stage
  segments?: number[]; // tier A: COTS in each complete 2,000 m2 tow segment, shown for review; the level uses cots and areaM2
  pathM?: number; // tier B: path length only (no area, density or level)
}
// Demo upload details, so each report states how the survey was filmed (D6). Demo tracks carry no times, so no mean speed is shown for them.
const det = (filmedMethod: FilmedMethod, depthM: number, extra: Partial<SurveyDetails> = {}): SurveyDetails =>
  ({ startTime: "08:00", filmedMethod, depthM, crew: [], sourceKind: "sbps", positionSource: "none", videos: [], ...extra });
const tierA = (areaM2: number, filmedMethod: FilmedMethod = "tow", depthM = 6) =>
  det(filmedMethod, depthM, { presetId: "p1", preset: PRESETS[0], positionSource: "gpx", pathSource: "gpx", pathLengthM: areaM2 / PRESETS[0].swathM, gpx: { name: "demo-track.gpx", points: 1000, distanceM: areaM2 / PRESETS[0].swathM } });
const declared = (filmedMethod: FilmedMethod, depthM: number, pathLengthM: number) =>
  det(filmedMethod, depthM, { sourceKind: "trained_volunteer", positionSource: "length", pathSource: "length", pathLengthM });
export const SURVEYS: Survey[] = [
  // Tier A demo level ranges (95% interval of the pooled count). AIMS (2024a), per tow: a1 Severe, a2 Established to Severe,
  // a3 No Outbreak to Established, a4 No Outbreak (to Established once sv08 is approved), a5 No COTS Observed to Potential,
  // a6 No Outbreak to Severe (small area, wide range). Dumas, per ha: a1 Confirmed, a5 No COTS Observed to Non-outbreak, the rest Non-outbreak.
  { id: "sv01", areaId: "a1", date: "2026-11-21", tier: "A", status: "Official", cots: 220, areaM2: 16600, segments: [28, 28, 27, 28, 27, 27, 28, 27], minutes: 38, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-11-21T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-11-21T16:00:00.000Z" }, details: tierA(16600) },
  { id: "sv02", areaId: "a1", date: "2026-10-18", tier: "A", status: "Official", cots: 130, areaM2: 12000, segments: [23, 21, 21, 23, 21, 21], minutes: 35, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-10-18T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-10-18T16:00:00.000Z" }, details: tierA(12000) },
  { id: "sv03", areaId: "a2", date: "2026-11-18", tier: "A", status: "Official", cots: 12, areaM2: 30000, segments: [1, 0, 1, 1, 0, 2, 1, 0, 1, 1, 0, 2, 1, 0, 1], minutes: 30, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-11-18T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-11-18T16:00:00.000Z" }, details: tierA(24000, "tow", 8) },
  { id: "sv04", areaId: "a2", date: "2026-12-03", tier: "B", status: "Approved", cots: 19, pathM: 1650, minutes: 24, source: "volunteer", reporter: "Volunteer Diver (demo)", uploadedBy: "volunteer1", review: { by: "analyst1", at: "2026-12-04T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-12-04T06:00:00.000Z" }, details: declared("scuba", 9, 1650) },
  { id: "sv05", areaId: "a3", date: "2026-11-09", tier: "A", status: "Official", cots: 4, areaM2: 50000, segments: [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0], minutes: 27, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-11-09T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-11-09T16:00:00.000Z" }, details: tierA(20000, "snorkel", 4) },
  { id: "sv06", areaId: "a3", date: "2026-12-05", tier: "C", status: "Approved", cots: 11, minutes: 14, source: "public", reporter: "Community report (demo)", review: { by: "analyst1", at: "2026-12-06T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-12-06T06:00:00.000Z" }, details: det("snorkel", 3, { sourceKind: "public" }) },
  { id: "sv07", areaId: "a4", date: "2026-11-27", tier: "A", status: "Official", cots: 1, areaM2: 120000, segments: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], minutes: 41, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-11-27T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-11-27T16:00:00.000Z" }, details: tierA(24900, "tow", 10) },
  { id: "sv08", areaId: "a4", date: "2026-12-08", tier: "A", status: "Pending Review", cots: 9, areaM2: 26000, segments: [1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 0, 1, 0], minutes: 40, source: "sbps", reporter: "PAMO Officer (demo)", uploadedBy: "pamo1", details: tierA(26000, "tow", 10) },
  { id: "sv09", areaId: "a5", date: "2026-10-30", tier: "A", status: "Official", cots: 0, areaM2: 40000, segments: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], minutes: 22, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-10-30T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-10-30T16:00:00.000Z" }, details: tierA(22000) },
  { id: "sv10", areaId: "a5", date: "2026-12-07", tier: "B", status: "Pending Review", cots: 2, pathM: 1050, minutes: 17, source: "volunteer", reporter: "Volunteer Diver (demo)", uploadedBy: "volunteer1", details: declared("scuba", 7, 1050) },
  { id: "sv11", areaId: "a6", date: "2026-11-02", tier: "A", status: "Official", cots: 2, areaM2: 6500, segments: [1, 0, 1], minutes: 12, source: "sbps", reporter: "Analyst (demo)", review: { by: "analyst1", at: "2026-11-02T06:00:00.000Z", decision: "Approved", remarks: "" }, report: { by: "analyst1", at: "2026-11-02T16:00:00.000Z" }, details: tierA(6500, "tow", 5) },
];
