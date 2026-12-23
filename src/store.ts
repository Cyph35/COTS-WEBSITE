import { AREAS, PRESETS, SEED_USERS, SURVEYS, type AccountStatus, type Area, type HeightPreset, type Role, type Survey, type User } from "./data/seed";
import { centroid, validateArea, type AreaForm } from "./logic/areas";
import { localToday, validatePreset, type PresetForm } from "./logic/presets";
import { validateAccount, validateIdentity, validateRegistration, type AccountForm, type RegisterForm } from "./logic/register";
import { expectedTier, uploadFlags } from "./logic/tier";
import { DEFAULT_SET, limitsOf, loadSet, SETS, UNITS, validateSet, type ThresholdSet } from "./logic/levels";
import { loadSettings, validateProcessing, type Processing, type Settings } from "./logic/settings";
import { demoFrames, recount, validBox, type Box } from "./logic/draft";
import { surveyReport } from "./logic/report";
import { buildAreaReport, type AreaReport } from "./logic/areaReport";

// shortcut: browser-only store (localStorage) and client-side SHA-256, because the real backend is a separate project.
// Upgrade: server API with salted slow hashing (argon2/bcrypt); this file is the only place that touches accounts.
const KEY = "cw_users";
const sha256 = async (t: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cotswatch:" + t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

// A damaged value reads as its default, so hand-edited or old browser data never leaves a blank page.
const read = <T>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; } };
export const users = (): User[] => read(KEY, []);
// The signed-in account, if it is active and has one of these roles.
const me = (...roles: Role[]) => users().find((u) => u.username === localStorage.getItem("cw_user") && u.status === "approved" && roles.includes(u.role));
const save = (u: User[]) => localStorage.setItem(KEY, JSON.stringify(u));

// Append-only audit log: who did what, to what, and when. Never holds a password. Written only after a change succeeds.
// shortcut: browser storage can be edited, so this proves nothing to an outsider; the backend keeps the real log (EDIT_LOG / REVIEW).
export interface AuditEntry { at: string; user: string; action: string; target: string; details?: string }
const AKEY = "cw_audit";
const readLog = (): AuditEntry[] => { try { const v = JSON.parse(localStorage.getItem(AKEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const auditLog = (): AuditEntry[] => readLog().reverse();
// The change is already saved when this runs: a damaged or full log must never turn it into an error.
const audit = (action: string, target: string, details?: string, user = localStorage.getItem("cw_user") ?? "unknown") => {
  try { localStorage.setItem(AKEY, JSON.stringify([...readLog(), { at: new Date().toISOString(), user, action, target, ...(details ? { details } : {}) }])); } catch { /* see above */ }
};
export const usernameTaken = (n: string) => users().some((u) => u.username.toLowerCase() === n.trim().toLowerCase());
export const resetDemo = () => { localStorage.removeItem(AKEY); localStorage.removeItem(RKEY); localStorage.removeItem(ZKEY); localStorage.removeItem(PKEY); localStorage.removeItem("cw_settings"); localStorage.removeItem(KEY); localStorage.removeItem("cw_surveys"); localStorage.removeItem("cw_user"); };

const SKEY = "cw_surveys";
export const surveys = (): Survey[] => read(SKEY, []);
export function addSurvey(s: Omit<Survey, "id">): Survey {
  const user = me("pamo", "analyst", "volunteer");
  if (!user) throw new Error("Only an active PAMO, analyst or volunteer account can upload a survey.");
  if (s.status !== "Created" && s.status !== "Uploaded") throw new Error("A new survey starts as Created or Uploaded.");
  const area = areas().find((a) => a.id === s.areaId);
  if (area?.status !== "open") throw new Error("This survey area is not open. Choose an Open area.");
  const volunteer = user.role === "volunteer", untrained = volunteer && !user.trained;
  // A volunteer's source comes from the account, as in the form, so a stale form cannot label an untrained report as trained.
  if (volunteer) s = { ...s, source: untrained ? "public" : "volunteer", ...(s.details ? { details: { ...s.details, sourceKind: untrained ? "public" : "trained_volunteer" } } : {}) };
  // The preset is copied onto the survey, so a later recalibration never changes the area of an earlier survey.
  const preset = s.details?.presetId ? presets().find((p) => p.id === s.details!.presetId && p.active) : undefined;
  if (s.details?.presetId && !preset) throw new Error("This height preset is not available. Choose an active preset.");
  // The system assigns the tier (manuscript 3.4.3); the caller's value is only kept for rows without upload details.
  const d = s.details, hasGpx = d?.positionSource === "gpx" && !!d.gpx;
  const t = d && expectedTier({ hasGpx, hasPreset: hasGpx && !!preset, pathLengthM: d.pathLengthM, source: d.sourceKind, untrained, filmedMethod: d.filmedMethod });
  const tier = untrained ? "C" : t ? t.tier : s.tier;
  // FR-24 and Table 31: a failed check flags the report for the analyst; the caller's flags are never kept.
  const details = d && { ...d, ...(preset ? { preset } : {}), flags: [...(t && t.flag ? [t.flag] : []), ...uploadFlags(d, area)] };
  const list = surveys();
  const n = list.reduce((m, x) => Math.max(m, Number(x.id.slice(2)) || 0), 0) + 1;
  // A new survey has no review, report, Draft edits, frames or failure, whatever the caller sends.
  const { review: _r, report: _p, editedBy: _e, frames: _f, failure: _x, ...fresh } = s;
  const row = { ...fresh, tier, ...(details ? { details } : {}), uploadedBy: user.username, id: `sv${String(n).padStart(2, "0")}` };
  localStorage.setItem(SKEY, JSON.stringify([...list, row]));
  audit("Survey created", row.id, `${row.areaId}, ${row.status}`);
  return row;
}

// Manuscript: only an SBPS analyst sets Approved or Rejected, never on a survey they uploaded or edited in Draft.
// Rows saved before uploadedBy existed fall back to the reporter's display name.
export const isOwnSurvey = (s: Survey, u: Pick<User, "username" | "name">) =>
  (s.uploadedBy ? s.uploadedBy === u.username : s.reporter === u.name) || !!s.editedBy?.includes(u.username);
export function reviewSurvey(id: string, decision: "Approved" | "Rejected", remarks: string) {
  if (decision !== "Approved" && decision !== "Rejected") throw new Error("Unknown decision.");
  const me = users().find((u) => u.username === localStorage.getItem("cw_user") && u.role === "analyst" && u.status === "approved");
  if (!me) throw new Error("Only an active analyst can approve or reject a survey.");
  const list = surveys();
  const s = list.find((x) => x.id === id);
  if (!s) throw new Error("Survey not found.");
  if (s.status !== "Pending Review") throw new Error(`This survey is not waiting for review (status: ${s.status}).`);
  if (isOwnSurvey(s, me)) throw new Error("You uploaded or edited this survey, so another analyst must review it.");
  const r = remarks.trim().slice(0, 500);
  if (decision === "Rejected" && !r) throw new Error("Give remarks: say why the survey is rejected.");
  const at = new Date().toISOString();
  // FR-16: the review frames leave online storage at approval or rejection; the counts stay.
  const { frames: _f, ...rest } = s;
  const reviewed: Survey = { ...rest, status: decision, review: { by: me.username, at, decision, remarks: r } };
  const done = decision === "Approved" ? withReport(reviewed, me.username, at, list) : reviewed;
  putSurvey(done);
  audit(decision === "Approved" ? "Survey approved" : "Survey rejected", id, decision === "Approved" ? [`${done.status}, report generated`, r].filter(Boolean).join(": ") : r);
}

// UC-09 (decision D1): approval generates the official report in the same step. Tier A becomes Official; tier B and C stay
// Approved (unverified). The rows are a snapshot: a report never changes when later surveys, dates or settings change.
function withReport(s: Survey, by: string, at: string, list: Survey[]): Survey {
  const done: Survey = { ...s, status: s.tier === "A" ? "Official" : "Approved", report: { by, at } };
  const rows = surveyReport(done, list.map((x) => (x.id === s.id ? done : x)), getSettings(), new Date(), areas());
  return { ...done, report: { by, at, rows } };
}

// Survey areas (UC-20): the demo list until an administrator saves one.
const PKEY = "cw_presets";
export const presets = (): HeightPreset[] => { try { const v = JSON.parse(localStorage.getItem(PKEY) ?? "null"); return Array.isArray(v) ? v : PRESETS; } catch { return PRESETS; } };
export function savePreset(f: PresetForm, id?: string): HeightPreset {
  if (!users().some((u) => u.username === localStorage.getItem("cw_user") && u.role === "admin" && u.status === "approved")) throw new Error("Only an active administrator can manage height presets.");
  const list = presets();
  const old = id ? list.find((p) => p.id === id) : undefined;
  if (id && !old) throw new Error("Height preset not found.");
  const e = validatePreset(f, list, localToday(), id);
  if (Object.keys(e).length) throw new Error(Object.values(e).join(" "));
  const p: HeightPreset = { id: old?.id ?? `p${list.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0) + 1}`, name: f.name.trim(), heightM: f.heightM,
    swathM: f.swathM, swathRangeM: f.swathRangeM, laybackM: f.laybackM, calibratedOn: f.calibratedOn, active: f.active };
  localStorage.setItem(PKEY, JSON.stringify(old ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]));
  audit(old ? "Height preset updated" : "Height preset created", p.name, `swath ${p.swathM} m, layback ${p.laybackM} m, calibrated ${p.calibratedOn}, ${p.active ? "active" : "inactive"}`);
  return p;
}

const ZKEY = "cw_areas";
export const areas = (): Area[] => { try { const v = JSON.parse(localStorage.getItem(ZKEY) ?? "null"); return Array.isArray(v) ? v : AREAS; } catch { return AREAS; } };
export function saveArea(f: AreaForm, id?: string): Area {
  if (!users().some((u) => u.username === localStorage.getItem("cw_user") && u.role === "admin" && u.status === "approved")) throw new Error("Only an active administrator can manage survey areas.");
  const list = areas();
  const old = id ? list.find((a) => a.id === id) : undefined;
  if (id && !old) throw new Error("Area not found.");
  const e = validateArea(f, list, id);
  if (Object.keys(e).length) throw new Error(Object.values(e).join(" "));
  const a: Area = { id: old?.id ?? `a${list.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0) + 1}`, name: f.name.trim(), municipality: f.municipality.trim(),
    ...centroid(f.polygon), depthMin: f.depthMin, depthMax: f.depthMax, status: f.status, note: f.note.trim().slice(0, 300), polygon: f.polygon,
    announcement: f.announcement.trim().slice(0, 500), opens: f.opens, closes: f.closes };
  localStorage.setItem(ZKEY, JSON.stringify(old ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a]));
  audit(old ? "Area updated" : "Area created", a.name, `status ${a.status}`);
  return a;
}

// Area reports (UC-22): snapshots, newest first.
const RKEY = "cw_area_reports";
export const areaReports = (): AreaReport[] => { try { const v = JSON.parse(localStorage.getItem(RKEY) ?? "[]"); return Array.isArray(v) ? [...v].reverse() : []; } catch { return []; } };
export function generateAreaReport(areaId: string, from: string, to: string): AreaReport {
  const me = users().find((u) => u.username === localStorage.getItem("cw_user") && u.role === "analyst" && u.status === "approved");
  if (!me) throw new Error("Only an active analyst can export area reports.");
  const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
  if (!isDay(from) || !isDay(to) || from > to) throw new Error("Choose a period whose start is on or before its end.");
  if (!areas().some((a) => a.id === areaId)) throw new Error("Unknown area.");
  const r = buildAreaReport(areaId, from, to, surveys(), getSettings(), me.username, new Date(), areas());
  if (!r) throw new Error("This area has no approved survey in that period. Nothing was saved.");
  localStorage.setItem(RKEY, JSON.stringify([...areaReports().reverse(), r]));
  audit("Area report generated", areaId, `${from} to ${to}, ${r.evidence.length - 1} surveys`);
  return r;
}

// Draft mode (manuscript): PAMO personnel and analysts correct counts only by adding or removing boxes; each edit is logged.
const editor = () => {
  const me = users().find((u) => u.username === localStorage.getItem("cw_user") && (u.role === "pamo" || u.role === "analyst") && u.status === "approved");
  if (!me) throw new Error("Only active PAMO or analyst accounts can edit in Draft.");
  return me.username;
};
const putSurvey = (s: Survey) => localStorage.setItem(SKEY, JSON.stringify(surveys().map((x) => (x.id === s.id ? s : x))));
export function openDraft(id: string) {
  editor();
  const s = surveys().find((x) => x.id === id);
  if (!s) throw new Error("Survey not found.");
  if (s.status !== "Pending Review" && s.status !== "Editing") throw new Error(`This survey is not waiting for review (status: ${s.status}).`);
  if (s.status === "Editing" && s.frames) return;
  putSurvey({ ...s, status: "Editing", frames: s.frames ?? demoFrames(s) });
  audit("Draft opened", id);
}
export function editBox(id: string, frame: number, op: { add: Omit<Box, "by"> } | { remove: number }, remarks: string) {
  const me = editor();
  const s = surveys().find((x) => x.id === id);
  if (!s) throw new Error("Survey not found.");
  if (s.status !== "Editing" || !s.frames) throw new Error("Open Draft first.");
  const f = s.frames[frame];
  if (!f) throw new Error("No such frame.");
  let boxes: Box[];
  if ("add" in op) {
    const b = { x: op.add.x, y: op.add.y, w: op.add.w, h: op.add.h };
    if (!validBox(b)) throw new Error("The box must lie inside the frame.");
    boxes = [...f.boxes, { ...b, by: me }];
  } else {
    if (!f.boxes[op.remove]) throw new Error("No such box in this frame.");
    boxes = f.boxes.filter((_, i) => i !== op.remove);
  }
  const frames = s.frames.map((x, i) => (i === frame ? { ...x, boxes } : x));
  // cots moves by exactly one per edit, so a leftover piece outside the segments is kept.
  const { segments } = recount(frames);
  const cots = s.cots + ("add" in op ? 1 : -1);
  putSurvey({ ...s, frames, cots, ...(segments ? { segments } : {}), editedBy: s.editedBy?.includes(me) ? s.editedBy : [...(s.editedBy ?? []), me] });
  const r = remarks.trim().slice(0, 500);
  audit("add" in op ? "Box added" : "Box removed", id, `frame ${frame + 1}${r ? `: ${r}` : ""}`);
}
// Manuscript FR: after Draft the survey returns to Pending Review for an analyst who did not upload or edit it.
export function finishDraft(id: string) {
  editor();
  const s = surveys().find((x) => x.id === id);
  if (!s || s.status !== "Editing") throw new Error("This survey is not in Draft.");
  putSurvey({ ...s, status: "Pending Review" });
  audit("Draft finished", id, `${s.cots} COTS`);
}

// shortcut: demo stand-in for the processing worker (backend plan A4); counts are made up but repeatable per survey id.
// Upgrade: the worker sets these from the real detector and tracker, and this function goes.
const queued = (id: string) => {
  const user = me("pamo", "analyst", "volunteer");
  const s = surveys().find((x) => x.id === id);
  if (!s) throw new Error("Survey not found.");
  if (!user || (user.role === "volunteer" && s.uploadedBy !== user.username)) throw new Error("Only PAMO, an analyst or the volunteer who uploaded it can start processing.");
  if (s.status !== "Uploaded" && s.status !== "Processing") throw new Error(`This survey is not waiting for processing (status: ${s.status}).`);
  return s;
};
export function simulateProcessing(id: string) {
  const s = queued(id);
  let seed = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 16) % n; };
  const d = s.details;
  let done: Survey;
  if (s.tier === "A") {
    const swath = d?.preset?.swathM ?? 2;
    // Planned sections are 100 m² each, so 20 make one 2,000 m² tow segment.
    const n = Math.max(1, Math.floor(d?.plannedSections ? d.plannedSections / 20 : ((d?.pathLengthM ?? 16000 / swath) * swath) / 2000));
    const segments = Array.from({ length: n }, () => rnd(4));
    done = { ...s, segments, areaM2: n * 2000, cots: segments.reduce((a, b) => a + b, 0) };
  } else done = { ...s, cots: 1 + rnd(15), ...(s.tier === "B" ? { pathM: d?.pathLengthM ?? 1000 + rnd(10) * 100 } : {}) };
  putSurvey({ ...done, status: "Pending Review" });
  audit("Processing finished (demo)", id, `${done.cots} COTS`);
}
// UC-06 alternative path 6a: a stage fails, so the survey is Failed with the error message until someone reprocesses it.
export function simulateFailure(id: string, reason = "Detection stage stopped: the video could not be decoded at 12:40.") {
  const s = queued(id);
  putSurvey({ ...s, status: "Failed", failure: { reason, at: new Date().toISOString() } });
  audit("Processing failed (demo)", id, reason);
}
// UC-06 extension (Reprocess Failed Job): PAMO, an analyst or the volunteer who uploaded it (Table 33: "Own surveys") queues the job again.
export const canReprocess = (s: Survey, u?: Pick<User, "username" | "role">) => !!u && (u.role === "pamo" || u.role === "analyst" || (u.role === "volunteer" && s.uploadedBy === u.username));
export function reprocessSurvey(id: string) {
  const s = surveys().find((x) => x.id === id);
  if (!s) throw new Error("Survey not found.");
  if (!canReprocess(s, me("pamo", "analyst", "volunteer"))) throw new Error("Only PAMO, an analyst or the volunteer who uploaded it can reprocess this survey.");
  if (s.status !== "Failed") throw new Error(`Only a Failed survey can be reprocessed (status: ${s.status}).`);
  const { failure: _x, ...rest } = s;
  putSurvey({ ...rest, status: "Processing" });
  audit("Survey reprocessed", id, s.failure?.reason);
}
export const restoreDemo = async () => { resetDemo(); await initStore(); };
// Adds the demo areas, presets and surveys that are missing; keeps accounts and anything an administrator saved.
export function loadDemoData() {
  const add = <T extends { id: string }>(key: string, now: T[], seed: T[]) => localStorage.setItem(key, JSON.stringify([...now, ...seed.filter((x) => !now.some((y) => y.id === x.id))]));
  add(ZKEY, areas(), AREAS); add(PKEY, presets(), PRESETS); add(SKEY, surveys(), SURVEYS);
  audit("Demo data loaded", "areas, presets, surveys");
};

export async function initStore() {
  if (!localStorage.getItem(SKEY)) localStorage.setItem(SKEY, JSON.stringify(SURVEYS));
  // Demo rows saved by an older version have no uploader, which "My reports" needs.
  else {
    const list = surveys();
    localStorage.setItem(SKEY, JSON.stringify(list.map((s) => {
      const uploadedBy = s.uploadedBy ?? SURVEYS.find((d) => d.id === s.id && d.date === s.date && d.reporter === s.reporter)?.uploadedBy;
      const s1 = uploadedBy ? { ...s, uploadedBy } : s;
      if (!["Approved", "Official", "Rejected"].includes(s1.status)) return s1;
      // Decided rows saved by an older version lose their review frames (FR-16), and an Approved row gets the report
      // that approval now makes (D1), so no survey is left waiting for a separate "Generate reports" step.
      const { frames: _f, ...row } = s1;
      return row.status === "Approved" && !row.report ? withReport(row, row.review?.by ?? "unknown", row.review?.at ?? new Date().toISOString(), list) : row;
    })));
  }
  if (localStorage.getItem(KEY)) return;
  save(await Promise.all(SEED_USERS.map(async ({ password, ...s }, i) => ({ ...s, id: `u${i + 1}`, passHash: await sha256(password) }))));
}

export async function register(f: RegisterForm): Promise<User> {
  const list = users();
  if (Object.keys(validateRegistration(f, () => false)).length) throw new Error("invalid registration");
  if (usernameTaken(f.username)) throw new Error("username taken");
  const u: User = { id: `u${list.length + 1}`, username: f.username.trim(), passHash: await sha256(f.password), name: f.name.trim(),
    role: "volunteer", location: f.location.trim().slice(0, 200), status: "pending", trained: false, createdAt: new Date().toISOString().slice(0, 10) };
  save([...list, u]);
  audit("Registration submitted", u.username, undefined, u.username);
  return u;
}

// shortcut: demo-only enforcement (browser storage can be edited); the real backend must repeat these checks with the caller's role.
const NEXT: Record<AccountStatus, AccountStatus[]> = { pending: ["approved", "rejected"], approved: ["deactivated"], deactivated: ["approved"], rejected: [] };
// Accounts are never deleted, only deactivated. The last active admin cannot be switched off, or nobody could manage accounts.
// UC-19: rejecting a request needs a reason; the decision is stored with the administrator and the time.
export function setStatus(id: string, status: AccountStatus, reason = "") {
  const admin = me("admin");
  if (!admin) throw new Error("Only an active administrator can change an account.");
  const list = users(), u = list.find((x) => x.id === id);
  if (!u) throw new Error("no such account");
  if (!NEXT[u.status].includes(status)) throw new Error(`${u.status} to ${status} not allowed`);
  if (status !== "approved" && isLastAdmin(u, list)) throw new Error("last active admin");
  if (status === "deactivated" && u.id === admin.id) throw new Error("You cannot deactivate your own account."); // UC-15 step 4
  const why = status === "rejected" ? reason.trim().slice(0, 500) : "";
  if (status === "rejected" && !why) throw new Error("Enter a reason for rejecting this request.");
  const decision = u.status === "pending" ? { approvedBy: admin.username, approvedAt: new Date().toISOString(), ...(why ? { rejectReason: why } : {}) } : {};
  save(list.map((x) => (x.id === id ? { ...x, status, ...decision } : x)));
  audit(status === "approved" ? (u.status === "deactivated" ? "Account reactivated" : "Account approved") : status === "rejected" ? "Account rejected" : "Account deactivated", u.username, why || undefined);
}
// UC-15: the administrator edits the full name or role. Table 33 note: a PAMO staff member may be given the SBPS analyst role.
export function updateAccount(id: string, f: { name: string; role: Role }): User {
  const admin = me("admin");
  if (!admin) throw new Error("Only an active administrator can edit an account.");
  const list = users(), u = list.find((x) => x.id === id);
  if (!u) throw new Error("Account not found.");
  if (!ROLES.includes(f.role)) throw new Error("Unknown role.");
  const e = validateIdentity({ name: f.name, username: u.username }, () => false);
  if (e.name) throw new Error(e.name);
  if (f.role !== "admin" && isLastAdmin(u, list)) throw new Error("last active admin");
  if (f.role !== u.role && u.id === admin.id) throw new Error("You cannot change your own role.");
  const name = f.name.trim();
  if (name === u.name && f.role === u.role) return u;
  // Table 30: PAMO personnel and SBPS analysts are trained; a volunteer keeps a mark only the administrator gave.
  const next: User = { ...u, name, role: f.role, trained: f.role !== "volunteer" || (u.role === "volunteer" && u.trained) };
  save(list.map((x) => (x.id === id ? next : x)));
  audit("Account edited", u.username, [name !== u.name && `name ${u.name} to ${name}`, f.role !== u.role && `role ${u.role} to ${f.role}`].filter(Boolean).join("; "));
  return next;
}
// UC-19: a trained volunteer's declared path length is accepted, so their reports can be more than tier C.
export function setTrained(id: string, trained: boolean) {
  const list = users();
  if (!list.some((u) => u.username === localStorage.getItem("cw_user") && u.role === "admin" && u.status === "approved")) throw new Error("Only an active administrator can change the trained mark.");
  const u = list.find((x) => x.id === id);
  if (u?.role !== "volunteer" || u.status !== "approved") throw new Error("Only an active volunteer can be marked as trained.");
  save(list.map((x) => (x.id === id ? { ...x, trained } : x)));
  audit(trained ? "Volunteer marked as trained" : "Trained mark removed", u.username);
}
export const isLastAdmin = (u: User, list = users()) => u.role === "admin" && u.status === "approved" && list.filter((x) => x.role === "admin" && x.status === "approved").length === 1;

// Active threshold set (manuscript Section 3.5.3: the engine reads it; no limit lives in program code).
const TKEY = "cw_settings";
export const getSettings = (): Settings => loadSettings(read(TKEY, null));
/** Processing values left out keep their saved values. */
export function saveSettings(set: ThresholdSet & Partial<Processing>) {
  if (!me("analyst")) throw new Error("Only an active analyst can change the settings.");
  const { draftIntervalS, sampleFps, boundaryFlagM } = getSettings(), s = { draftIntervalS, sampleFps, boundaryFlagM, ...set };
  if (Object.keys({ ...validateSet(s), ...validateProcessing(s) }).length) throw new Error("invalid settings");
  localStorage.setItem(TKEY, JSON.stringify({ ...s, name: s.name.trim() }));
  audit("Settings saved", s.name.trim(), `set ${SETS[s.id].short}; limits ${limitsOf(s).join(" / ")} ${UNITS[s.unit].text}; ${s.minSites} sites; period ${s.period ? `${s.period.from} to ${s.period.to}` : "all"}; Draft interval ${s.draftIntervalS} s; sampling ${s.sampleFps} fps; boundary flag ${s.boundaryFlagM} m`);
}
export const resetSettings = () => { if (!me("analyst")) throw new Error("Only an active analyst can change the settings."); if (localStorage.getItem(TKEY) === null) return; localStorage.removeItem(TKEY); audit("Settings reset to default", DEFAULT_SET.name); };

// "Start fresh": empty lists (not missing keys), so initStore does not add the demo data back.
export const startFresh = () => { resetDemo(); localStorage.setItem(ZKEY, "[]"); localStorage.setItem(PKEY, "[]"); localStorage.setItem(KEY, "[]"); localStorage.setItem(SKEY, "[]"); };
export const needsFirstAdmin = () => !users().some((u) => u.role === "admin");
// Only possible while no admin exists at all; afterwards admins are created from the Accounts page.
export async function createFirstAdmin(f: AccountForm): Promise<User> {
  if (!needsFirstAdmin()) throw new Error("an administrator already exists");
  if (Object.keys(validateAccount(f, usernameTaken)).length) throw new Error("invalid form");
  const passHash = await sha256(f.password);
  if (!needsFirstAdmin()) throw new Error("an administrator already exists"); // re-check after the await
  const u: User = { id: `u${users().length + 1}`, username: f.username.trim(), passHash, name: f.name.trim(),
    role: "admin", status: "approved", trained: true, createdAt: new Date().toISOString().slice(0, 10) };
  save([...users(), u]);
  audit("First administrator created", u.username, undefined, u.username);
  return u;
}

// UC-15: the administrator adds an account (username, full name, role; the role list includes Volunteer) with a one-time
// random password. It is approved at once and must change the password at first sign-in (UC-03).
export type StaffForm = { name: string; username: string; role: Role };
const ROLES: Role[] = ["pamo", "analyst", "volunteer", "admin"];
const ALNUM = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; // no 0/O, 1/l/I: read aloud or copied by hand
const tempPw = () => [...crypto.getRandomValues(new Uint32Array(12))].map((n) => ALNUM[n % ALNUM.length]).join("");
export async function createStaff(f: StaffForm): Promise<{ user: User; tempPassword: string }> {
  if (!me("admin")) throw new Error("Only an active administrator can add accounts.");
  if (!ROLES.includes(f.role)) throw new Error("role must be pamo, analyst, volunteer or admin");
  const e = validateIdentity(f, () => false);
  if (e.username) throw new Error(`username: ${e.username}`);
  if (e.name) throw new Error(e.name);
  const tempPassword = tempPw(), passHash = await sha256(tempPassword);
  // Read and check after the await, so two quick submits cannot both save.
  if (usernameTaken(f.username)) throw new Error("username taken");
  const list = users();
  // A volunteer is trained only when the administrator marks it (UC-19 3b).
  const user: User = { id: `u${list.length + 1}`, username: f.username.trim(), passHash, name: f.name.trim(),
    role: f.role, status: "approved", trained: f.role !== "volunteer", createdAt: new Date().toISOString().slice(0, 10), mustChange: true };
  save([...list, user]);
  audit("Account created", user.username, `role ${user.role}; must change password`);
  return { user, tempPassword };
}
// Admin sets a new temporary password (shown once) and forces a change at next sign-in.
export async function resetPassword(id: string): Promise<string> {
  const temp = tempPw(), passHash = await sha256(temp);
  // Checked after the await, so a sign-out or deactivation meanwhile still blocks the save.
  const me = localStorage.getItem("cw_user"), list = users(), u = list.find((x) => x.id === id);
  if (!list.some((x) => x.username === me && x.role === "admin" && x.status === "approved")) throw new Error("Only an active administrator can reset passwords.");
  if (!u) throw new Error("Account not found.");
  if (u.username === me) throw new Error("Use change password for your own account.");
  if (u.status !== "approved" && u.status !== "deactivated") throw new Error("Only active or deactivated accounts can be reset.");
  save(list.map((x) => (x.id === id ? { ...x, passHash, mustChange: true } : x)));
  audit("Password reset", u.username);
  return temp;
}
export async function changePassword(id: string, current: string, next: string) {
  const [curHash, passHash] = await Promise.all([sha256(current), sha256(next)]);
  const list = users(), u = list.find((x) => x.id === id);
  if (!u || u.passHash !== curHash) throw new Error("current password is wrong");
  if (u.status !== "approved") throw new Error("account not active");
  if (next.length < 8) throw new Error("use at least 8 characters");
  if (next === current) throw new Error("new password must be different");
  // shortcut: temporary passwords never expire in the demo; the backend must expire them (e.g. 7 days).
  save(list.map((x) => (x.id === id ? { ...x, passHash, mustChange: false } : x)));
  audit("Password changed", u.username);
}

export type AuthResult = { ok: true; user: User } | { ok: false; reason: "wrong" | Exclude<AccountStatus, "approved"> };
export async function authenticate(username: string, password: string): Promise<AuthResult> {
  const u = users().find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
  if (!u || u.passHash !== (await sha256(password))) return { ok: false, reason: "wrong" };
  if (u.status !== "approved") return { ok: false, reason: u.status };
  return { ok: true, user: u };
}
