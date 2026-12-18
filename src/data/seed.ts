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
  { username: "admin1", password: "admin-pass", label: "Admin" },
  { username: "volunteer1", password: "vol-pass", label: "Volunteer" },
];
type Seed = Omit<User, "passHash" | "id"> & { password: string };
export const SEED_USERS: Seed[] = [
  { username: "pamo1", password: "pamo-pass", name: "PAMO Officer (demo)", email: "pamo@example.org", role: "pamo", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "analyst1", password: "analyst-pass", name: "Analyst (demo)", email: "analyst@example.org", role: "analyst", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "admin1", password: "admin-pass", name: "Administrator (demo)", email: "admin@example.org", role: "admin", org: "SBPS-PAMO", location: "Alabel", status: "approved", trained: true, createdAt: "2026-09-01" },
  { username: "volunteer1", password: "vol-pass", name: "Volunteer Diver (demo)", email: "diver@example.org", role: "volunteer", org: "Local dive club", location: "Maasim", status: "approved", trained: true, createdAt: "2026-10-12" },
  { username: "maria.santos", password: "demo-pass", name: "Maria Santos (demo)", email: "maria@example.org", role: "volunteer", org: "Coastal youth group", location: "Glan", status: "pending", trained: false, createdAt: "2026-12-07" },
  { username: "reefwatch.kiamba", password: "demo-pass", name: "Reef Watch Kiamba (demo)", email: "rw@example.org", role: "volunteer", org: "Reef Watch", location: "Kiamba", status: "pending", trained: false, createdAt: "2026-12-08" },
];
export interface Area { id: string; name: string; municipality: string; lat: number; lng: number; depthMin: number; depthMax: number; status: "open" | "closed" | "unpublished"; note: string }
// Demo positions sit just off each municipality's coast; they are not real survey sites.
export const AREAS: Area[] = [
  { id: "a1", name: "Site A (demo)", municipality: "Maasim", lat: 5.9, lng: 125.1, depthMin: 3, depthMax: 12, status: "open", note: "Fringing reef, sandy slope" },
  { id: "a2", name: "Site B (demo)", municipality: "Maitum", lat: 5.98, lng: 124.55, depthMin: 4, depthMax: 15, status: "open", note: "Patch reefs" },
  { id: "a3", name: "Site C (demo)", municipality: "Kiamba", lat: 5.9, lng: 124.74, depthMin: 2, depthMax: 9, status: "open", note: "Reef flat" },
  { id: "a4", name: "Site D (demo)", municipality: "Glan", lat: 5.8, lng: 125.15, depthMin: 5, depthMax: 18, status: "open", note: "Wall and slope" },
  { id: "a5", name: "Site E (demo)", municipality: "Alabel", lat: 6.02, lng: 125.22, depthMin: 3, depthMax: 10, status: "open", note: "Seagrass edge" },
  { id: "a6", name: "Site F (demo)", municipality: "Malapatan", lat: 5.9, lng: 125.2, depthMin: 3, depthMax: 8, status: "closed", note: "Small patch, closed" },
];
export type Tier = "A" | "B" | "C";
export type SurveyStatus = "Created" | "Uploaded" | "Processing" | "Failed" | "Pending Review" | "Editing" | "Approved" | "Official" | "Rejected";
export type SourceKind = "sbps" | "trained_volunteer" | "public";
export type PositionSource = "gpx" | "length" | "none";
export interface VideoInfo { name: string; sizeMb: number; durationS: number; width: number; height: number }
export interface GpxInfo { name: string; points: number; distanceM: number; start?: string; end?: string }
export interface SurveyDetails {
  presetId?: string; secchiM: number; visibilityM: number; depthMin: number; depthMax: number; plannedSections: number; crew: string[];
  sourceKind: SourceKind; positionSource: PositionSource; pathLengthM?: number; videos: VideoInfo[]; gpx?: GpxInfo;
}
export interface HeightPreset { id: string; name: string; swathM: number; laybackM: number }
// Demo presets: the swath comes from filming a tape measure on the seabed once per camera height.
export const PRESETS: HeightPreset[] = [
  { id: "p1", name: "Tow height 1.5 m", swathM: 2.0, laybackM: 6 },
  { id: "p2", name: "Tow height 2.0 m", swathM: 2.8, laybackM: 6 },
];
export interface Survey {
  id: string; areaId: string; date: string; tier: Tier; status: SurveyStatus; cots: number;
  areaM2?: number; minutes: number; source: "sbps" | "volunteer" | "public"; reporter: string; bandPct?: number; details?: SurveyDetails;
}
export const SURVEYS: Survey[] = [
  { id: "sv01", areaId: "a1", date: "2026-11-21", tier: "A", status: "Official", cots: 74, areaM2: 5200, minutes: 38, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv02", areaId: "a1", date: "2026-10-18", tier: "A", status: "Official", cots: 41, areaM2: 5000, minutes: 35, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv03", areaId: "a2", date: "2026-11-18", tier: "A", status: "Official", cots: 25, areaM2: 4100, minutes: 30, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv04", areaId: "a2", date: "2026-12-03", tier: "B", status: "Approved", cots: 19, areaM2: 3300, minutes: 24, source: "volunteer", reporter: "Volunteer Diver (demo)", bandPct: 25 },
  { id: "sv05", areaId: "a3", date: "2026-11-09", tier: "A", status: "Official", cots: 8, areaM2: 3600, minutes: 27, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv06", areaId: "a3", date: "2026-12-05", tier: "C", status: "Approved", cots: 11, minutes: 14, source: "public", reporter: "Community report (demo)" },
  { id: "sv07", areaId: "a4", date: "2026-11-27", tier: "A", status: "Official", cots: 4, areaM2: 6000, minutes: 41, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv08", areaId: "a4", date: "2026-12-08", tier: "A", status: "Pending Review", cots: 9, areaM2: 5800, minutes: 40, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv09", areaId: "a5", date: "2026-10-30", tier: "A", status: "Official", cots: 0, areaM2: 2800, minutes: 22, source: "sbps", reporter: "Analyst (demo)" },
  { id: "sv10", areaId: "a5", date: "2026-12-07", tier: "B", status: "Pending Review", cots: 2, areaM2: 2100, minutes: 17, source: "volunteer", reporter: "Volunteer Diver (demo)", bandPct: 30 },
  { id: "sv11", areaId: "a6", date: "2026-11-02", tier: "A", status: "Official", cots: 5, areaM2: 1500, minutes: 12, source: "sbps", reporter: "Analyst (demo)" },
];
