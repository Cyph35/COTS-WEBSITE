import { addSurvey, simulateProcessing, restoreDemo, loadDemoData, presets, savePreset, areas, areaReports, saveArea, auditLog, editBox, generateAreaReport, reprocessSurvey, resetPassword, simulateFailure, finishDraft, openDraft, reviewSurvey, surveys, authenticate, changePassword, createFirstAdmin, createStaff, getSettings, initStore, needsFirstAdmin, register, resetSettings, saveSettings, setStatus, setTrained, startFresh, updateAccount, usernameTaken, users } from "./store";
import { SURVEYS, type Survey } from "./data/seed";
import { AIMS_2024, DUMAS_2020, withLimits } from "./logic/levels";
import { PROCESSING } from "./logic/settings";
import { validateRegistration } from "./logic/register";

const good = { name: "Ana Reyes", username: "ana.reyes", location: "Brgy. Tango, Glan", password: "longenough1", confirm: "longenough1" };
beforeEach(async () => { localStorage.clear(); await initStore(); });
const signIn = (u: string) => localStorage.setItem("cw_user", u);
// Test fixture: writes a survey row as the backend would, bypassing the upload checks in addSurvey.
const put = (s: Omit<Survey, "id">, id = "sv90") => { localStorage.setItem("cw_surveys", JSON.stringify([...surveys(), { ...s, id }])); return surveys().find((x) => x.id === id)!; };

test("validation catches each bad field", () => {
  const e = validateRegistration({ ...good, name: "A", location: " ", username: "a b", password: "short", confirm: "other" }, () => false);
  expect(Object.keys(e).sort()).toEqual(["confirm", "location", "name", "password", "username"]);
  expect(validateRegistration(good, () => false)).toEqual({});
  expect(validateRegistration(good, () => true).username).toMatch(/already/);
});
test("new account is pending and cannot sign in until approved", async () => {
  await register(good);
  expect(usernameTaken("ANA.REYES")).toBe(true);
  expect(await authenticate("ana.reyes", "longenough1")).toEqual({ ok: false, reason: "pending" });
});
test("demo login works, wrong password and duplicate fail", async () => {
  expect((await authenticate("pamo1", "pamo-pass")).ok).toBe(true);
  expect(await authenticate("pamo1", "nope")).toEqual({ ok: false, reason: "wrong" });
  await register(good);
  await expect(register(good)).rejects.toThrow();
});
test("deactivated account cannot sign in; reactivated can", async () => {
  signIn("admin1");
  const id = users().find((u) => u.username === "pamo1")!.id;
  setStatus(id, "deactivated");
  expect(await authenticate("pamo1", "pamo-pass")).toEqual({ ok: false, reason: "deactivated" });
  setStatus(id, "approved");
  expect((await authenticate("pamo1", "pamo-pass")).ok).toBe(true);
});
test("the last active admin cannot be deactivated or rejected", () => {
  signIn("admin1");
  const id = users().find((u) => u.role === "admin")!.id;
  expect(() => setStatus(id, "deactivated")).toThrow(/last active admin/);
  expect(() => setStatus(id, "rejected")).toThrow(/not allowed/);
  expect(users().find((u) => u.id === id)!.status).toBe("approved");
});
test("setStatus only allows the four account transitions", () => {
  signIn("admin1");
  const id = users().find((u) => u.username === "maria.santos")!.id;
  expect(() => setStatus(id, "deactivated")).toThrow(/not allowed/);
  setStatus(id, "rejected", "No location given");
  expect(() => setStatus(id, "approved")).toThrow(/not allowed/);
});
test("UC-18: registration stores the doc's USER fields only, as a pending volunteer", async () => {
  const u = await register(good);
  expect(u).toMatchObject({ name: "Ana Reyes", username: "ana.reyes", location: "Brgy. Tango, Glan", role: "volunteer", status: "pending", trained: false });
  expect(Object.keys(u).sort()).toEqual(["createdAt", "id", "location", "name", "passHash", "role", "status", "trained", "username"]);
  expect(JSON.stringify(users())).not.toContain("longenough1");
});
test("UC-19: rejecting needs a reason, which is stored with the administrator and the time and logged", async () => {
  signIn("admin1");
  const id = users().find((u) => u.username === "maria.santos")!.id;
  expect(() => setStatus(id, "rejected")).toThrow(/reason/);
  expect(() => setStatus(id, "rejected", "   ")).toThrow(/reason/);
  expect(users().find((u) => u.id === id)!.status).toBe("pending");
  setStatus(id, "rejected", "  Not a resident of the bay area  ");
  const u = users().find((x) => x.id === id)!;
  expect(u).toMatchObject({ status: "rejected", rejectReason: "Not a resident of the bay area", approvedBy: "admin1" });
  expect(Date.parse(u.approvedAt!)).not.toBeNaN();
  expect(auditLog()[0]).toMatchObject({ action: "Account rejected", target: "maria.santos", details: "Not a resident of the bay area" });
  expect(await authenticate("maria.santos", "demo-pass")).toEqual({ ok: false, reason: "rejected" });
});
test("UC-19: approving stores the administrator and the time, without a reason", () => {
  signIn("admin1");
  const id = users().find((u) => u.username === "reefwatch.kiamba")!.id;
  setStatus(id, "approved", "ignored");
  expect(users().find((u) => u.id === id)).toMatchObject({ status: "approved", approvedBy: "admin1" });
  expect(users().find((u) => u.id === id)!.rejectReason).toBeUndefined();
});
test("UC-15: an administrator cannot deactivate their own account", () => {
  signIn("admin1");
  const list = users(), a1 = list.find((u) => u.username === "admin1")!;
  localStorage.setItem("cw_users", JSON.stringify([...list, { ...a1, id: "u99", username: "admin2" }]));
  expect(() => setStatus(a1.id, "deactivated")).toThrow(/own account/);
  setStatus("u99", "deactivated");
});
describe("UC-15: edit full name and role", () => {
  const id = (n: string) => users().find((u) => u.username === n)!.id;
  test("an administrator renames an account and promotes PAMO personnel to SBPS analyst, logged", async () => {
    signIn("admin1");
    const u = updateAccount(id("pamo1"), { name: "  Pedro Cruz ", role: "analyst" });
    expect(u).toMatchObject({ name: "Pedro Cruz", role: "analyst", trained: true, status: "approved" });
    expect(users().find((x) => x.username === "pamo1")!.role).toBe("analyst");
    expect(auditLog()[0]).toMatchObject({ user: "admin1", action: "Account edited", target: "pamo1", details: "name PAMO Officer (demo) to Pedro Cruz; role pamo to analyst" });
    expect((await authenticate("pamo1", "pamo-pass")).ok).toBe(true);
  });
  test("no change saves and logs nothing; a blank name or unknown role is refused", () => {
    signIn("admin1");
    updateAccount(id("pamo1"), { name: "PAMO Officer (demo)", role: "pamo" });
    expect(() => updateAccount(id("pamo1"), { name: " ", role: "pamo" })).toThrow(/full name/);
    expect(() => updateAccount(id("pamo1"), { name: "Pedro", role: "boss" as never })).toThrow(/role/);
    expect(auditLog()).toEqual([]);
  });
  test("only an active administrator may edit", () => {
    for (const u of ["pamo1", "analyst1", "volunteer1", "nobody"]) {
      signIn(u);
      expect(() => updateAccount(id("pamo1"), { name: "X Y", role: "analyst" })).toThrow(/administrator/);
    }
    expect(users().find((u) => u.username === "pamo1")!.role).toBe("pamo");
  });
  test("the last active administrator cannot lose the admin role, but can fix their own name", () => {
    signIn("admin1");
    expect(() => updateAccount(id("admin1"), { name: "Administrator (demo)", role: "analyst" })).toThrow(/last active admin/);
    expect(updateAccount(id("admin1"), { name: "Office Admin", role: "admin" }).name).toBe("Office Admin");
  });
  test("with two administrators, neither can change their own role; one can demote the other", () => {
    signIn("admin1");
    const list = users(), a1 = list.find((u) => u.username === "admin1")!;
    localStorage.setItem("cw_users", JSON.stringify([...list, { ...a1, id: "u99", username: "admin2" }]));
    expect(() => updateAccount(a1.id, { name: a1.name, role: "pamo" })).toThrow(/own role/);
    expect(updateAccount("u99", { name: "Second Admin", role: "pamo" }).role).toBe("pamo");
    expect(users().find((u) => u.id === a1.id)!.role).toBe("admin");
  });
  test("a volunteer made PAMO is trained; PAMO made volunteer is not, until marked", () => {
    signIn("admin1");
    expect(updateAccount(id("pamo1"), { name: "PAMO Officer (demo)", role: "volunteer" }).trained).toBe(false);
    setTrained(id("pamo1"), true);
    expect(updateAccount(id("pamo1"), { name: "Renamed", role: "volunteer" }).trained).toBe(true);
    expect(updateAccount(id("pamo1"), { name: "Renamed", role: "pamo" }).trained).toBe(true);
  });
});
test("with two active admins one can be deactivated, then the other is the last", () => {
  signIn("admin1");
  const list = users(), a1 = list.find((u) => u.role === "admin")!;
  localStorage.setItem("cw_users", JSON.stringify([...list, { ...a1, id: "u99", username: "admin2" }]));
  setStatus("u99", "deactivated");
  expect(() => setStatus(a1.id, "deactivated")).toThrow(/last active admin/);
});
const staff = { name: "Juan Cruz", username: "juan.cruz", role: "analyst" as const };
test("createStaff makes an active account that must change its random temporary password", async () => {
  signIn("admin1");
  const { user, tempPassword } = await createStaff(staff);
  expect(tempPassword).toMatch(/^[A-Za-z0-9]{12}$/);
  expect(user).toMatchObject({ role: "analyst", status: "approved", mustChange: true });
  expect(JSON.stringify(users())).not.toContain(tempPassword);
  expect((await authenticate("juan.cruz", tempPassword)).ok).toBe(true);
  await expect(createStaff(staff)).rejects.toThrow(/taken/);
  await expect(createStaff({ ...staff, username: "x2", role: "boss" as never })).rejects.toThrow(/role/);
  await expect(createStaff({ ...staff, username: "xx3", name: " " })).rejects.toThrow(/full name/);
});
test("UC-15: the administrator may add a Volunteer; it is approved at once, untrained, with a temporary password", async () => {
  signIn("admin1");
  const { user, tempPassword } = await createStaff({ name: "Lito Diaz", username: "lito", role: "volunteer" });
  expect(user).toMatchObject({ role: "volunteer", status: "approved", trained: false, mustChange: true });
  expect(user.location).toBeUndefined();
  expect(await authenticate("lito", tempPassword)).toMatchObject({ ok: true });
  expect(auditLog()[0]).toMatchObject({ action: "Account created", target: "lito", details: "role volunteer; must change password" });
});
test("changePassword checks the old one, refuses the same, and clears mustChange", async () => {
  signIn("admin1");
  const { user, tempPassword } = await createStaff(staff);
  await expect(changePassword(user.id, "wrong", "newpass123")).rejects.toThrow(/current/);
  await expect(changePassword(user.id, tempPassword, tempPassword)).rejects.toThrow(/different/);
  await changePassword(user.id, tempPassword, "newpass123");
  expect(users().find((u) => u.id === user.id)!.mustChange).toBe(false);
  expect((await authenticate("juan.cruz", "newpass123")).ok).toBe(true);
});
test("two quick createStaff calls with one username make one account", async () => {
  signIn("admin1");
  const r = await Promise.allSettled([createStaff(staff), createStaff(staff)]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(users().filter((u) => u.username === "juan.cruz")).toHaveLength(1);
  await expect(createStaff({ ...staff, username: "bad name" })).rejects.toThrow(/username/);
});
test("a deactivated user cannot change the password", async () => {
  signIn("admin1");
  const { user, tempPassword } = await createStaff(staff);
  setStatus(user.id, "deactivated");
  await expect(changePassword(user.id, tempPassword, "newpass123")).rejects.toThrow(/not active/);
});
const first = { name: "Office Head", username: "head", password: "headpass1", confirm: "headpass1" };
test("start fresh leaves no accounts and no surveys, even after initStore", async () => {
  expect(needsFirstAdmin()).toBe(false);
  startFresh(); await initStore();
  expect(users()).toEqual([]);
  expect(localStorage.getItem("cw_surveys")).toBe("[]");
  expect(needsFirstAdmin()).toBe(true);
});
test("createFirstAdmin works only while no admin exists", async () => {
  await expect(createFirstAdmin(first)).rejects.toThrow(/already/);
  startFresh();
  const u = await createFirstAdmin(first);
  expect(u).toMatchObject({ role: "admin", status: "approved" });
  expect(u.mustChange).toBeFalsy();
  expect((await authenticate("head", "headpass1")).ok).toBe(true);
  expect(needsFirstAdmin()).toBe(false);
  await expect(createFirstAdmin({ ...first, username: "head2" })).rejects.toThrow(/already/);
});
test("threshold settings are saved, read back, refused when invalid, and reset", () => {
  signIn("analyst1");
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING }); // system default (D5)
  const mine = withLimits({ ...AIMS_2024, name: "SBPS 2027" }, [0.11, 0.22, 1]);
  saveSettings(mine);
  expect(getSettings()).toEqual({ ...mine, ...PROCESSING });
  expect(() => saveSettings({ ...mine, minSites: 3 })).toThrow(/invalid/);
  expect(() => saveSettings({ ...mine, draftIntervalS: 12 })).toThrow(/invalid/);
  expect(getSettings().minSites).toBe(5);
  saveSettings({ ...DUMAS_2020, sampleFps: 5 });
  expect(getSettings()).toEqual({ ...DUMAS_2020, ...PROCESSING, sampleFps: 5 });
  saveSettings(AIMS_2024); // processing values left out keep their saved values
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING, sampleFps: 5 });
  resetSettings();
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING });
});

describe("audit log", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  test("account decisions are logged with who, what and when, newest first", () => {
    as("admin1");
    const maria = users().find((u) => u.username === "maria.santos")!.id;
    setStatus(maria, "approved");
    setStatus(maria, "deactivated");
    const [last, first] = auditLog();
    expect(first).toMatchObject({ user: "admin1", action: "Account approved", target: "maria.santos" });
    expect(last).toMatchObject({ action: "Account deactivated", target: "maria.santos" });
    expect(Date.parse(last.at)).not.toBeNaN();
  });
  test("a refused change is not logged", () => {
    as("admin1");
    expect(() => setStatus(users().find((u) => u.role === "admin")!.id, "deactivated")).toThrow();
    expect(auditLog()).toEqual([]);
  });
  test("staff creation and password change are logged without any password", async () => {
    as("admin1");
    const { user, tempPassword } = await createStaff(staff);
    as("juan.cruz");
    await changePassword(user.id, tempPassword, "newpass123");
    expect(auditLog().map((e) => e.action)).toEqual(["Password changed", "Account created"]);
    expect(auditLog()[1].details).toMatch(/analyst/);
    expect(JSON.stringify(auditLog())).not.toMatch(new RegExp(`${tempPassword}|newpass123`));
  });
  test("settings saved and reset are logged with the set name", () => {
    as("analyst1");
    saveSettings(withLimits({ ...AIMS_2024, name: "SBPS 2027" }, [0.11, 0.22, 1]));
    resetSettings();
    expect(auditLog().map((e) => [e.user, e.action, e.target])).toEqual([
      ["analyst1", "Settings reset to default", "AIMS (2024a): system default threshold set"], ["analyst1", "Settings saved", "SBPS 2027"]]);
    expect(auditLog()[1].details).toBe("set AIMS (2024a); limits 0.11 / 0.22 / 1 COTS per tow; 5 sites; period all; Draft interval 8 s; sampling 3 fps; boundary flag 10 m");
  });
  test("registration, reject and reactivate are logged with the right labels", async () => {
    await register(good);
    as("admin1");
    const id = (n: string) => users().find((u) => u.username === n)!.id;
    setStatus(id("ana.reyes"), "rejected", "Duplicate request");
    setStatus(id("pamo1"), "deactivated");
    setStatus(id("pamo1"), "approved");
    expect(auditLog().map((e) => [e.user, e.action, e.target]).reverse()).toEqual([
      ["ana.reyes", "Registration submitted", "ana.reyes"], ["admin1", "Account rejected", "ana.reyes"],
      ["admin1", "Account deactivated", "pamo1"], ["admin1", "Account reactivated", "pamo1"]]);
  });
  test("a damaged log never blocks or undoes a change", () => {
    as("admin1");
    localStorage.setItem("cw_audit", "{not json");
    expect(auditLog()).toEqual([]);
    setStatus(users().find((u) => u.username === "maria.santos")!.id, "approved");
    expect(users().find((u) => u.username === "maria.santos")!.status).toBe("approved");
  });
  test("reset without a saved set logs nothing; no signed-in user shows as unknown", () => {
    as("analyst1");
    resetSettings();
    expect(auditLog()).toEqual([]);
    localStorage.removeItem("cw_user");
    loadDemoData();
    expect(auditLog()[0].user).toBe("unknown");
  });
  test("first administrator and new surveys are logged; an administrator cannot upload", async () => {
    startFresh();
    await createFirstAdmin(first);
    as("head");
    const area = saveArea({ name: "North reef", municipality: "Glan", depthMin: 3, depthMax: 12, note: "", status: "open", polygon: [[5.9, 125.1], [5.9, 125.12], [5.92, 125.12]], announcement: "", opens: "", closes: "" });
    expect(() => addSurvey({ ...SURVEYS[0], areaId: area.id, status: "Created" })).toThrow(/PAMO, analyst or volunteer/);
    localStorage.setItem("cw_users", JSON.stringify([...users(), { ...users()[0], id: "u2", username: "pamo9", role: "pamo" }]));
    as("pamo9");
    const s = addSurvey({ ...SURVEYS[0], areaId: area.id, status: "Created", details: undefined }); // startFresh has no presets
    expect(auditLog().map((e) => [e.user, e.action, e.target])).toEqual([["pamo9", "Survey created", s.id], ["head", "Area created", "North reef"], ["head", "First administrator created", "head"]]);
  });
});

describe("survey review", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const pending = () => surveys().find((s) => s.id === "sv08")!;
  test("analyst approves a Pending Review survey; status, reviewer and log are recorded", () => {
    as("analyst1");
    reviewSurvey("sv08", "Approved", "Counts match the frames.");
    const s = pending();
    expect(s.status).toBe("Official");
    expect(s.review).toMatchObject({ by: "analyst1", decision: "Approved", remarks: "Counts match the frames." });
    expect(auditLog()[0]).toMatchObject({ user: "analyst1", action: "Survey approved", target: "sv08", details: "Official, report generated: Counts match the frames." });
  });
  test("reject needs remarks", () => {
    as("analyst1");
    expect(() => reviewSurvey("sv08", "Rejected", "  ")).toThrow(/remarks/i);
    reviewSurvey("sv08", "Rejected", "Video too dark to check.");
    expect(pending().status).toBe("Rejected");
    expect(auditLog()[0].action).toBe("Survey rejected");
  });
  test("only an active analyst can review", () => {
    for (const u of ["pamo1", "admin1", "nobody"]) { as(u); expect(() => reviewSurvey("sv08", "Approved", "")).toThrow(/analyst/i); }
    expect(pending().status).toBe("Pending Review");
  });
  test("an analyst cannot review a survey they uploaded or edited", () => {
    as("analyst1");
    const own = put({ ...pending(), uploadedBy: "analyst1" });
    expect(() => reviewSurvey(own.id, "Approved", "")).toThrow(/uploaded or edited/);
    const edited = put({ ...pending(), uploadedBy: "pamo1", editedBy: ["analyst1"] }, "sv91");
    expect(() => reviewSurvey(edited.id, "Approved", "")).toThrow(/uploaded or edited/);
  });
  test("only Pending Review surveys can be reviewed (not mid-Draft), once", () => {
    as("analyst1");
    expect(() => reviewSurvey("sv01", "Rejected", "x")).toThrow(/not waiting/);
    as("pamo1"); openDraft("sv08"); as("analyst1");
    expect(() => reviewSurvey("sv08", "Approved", "")).toThrow(/not waiting/);
    as("pamo1"); finishDraft("sv08"); as("analyst1");
    reviewSurvey("sv08", "Approved", "");
    expect(() => reviewSurvey("sv08", "Rejected", "x")).toThrow(/not waiting/);
    expect(() => reviewSurvey("nope", "Approved", "")).toThrow(/not found/);
  });
});

describe("survey review hardening", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  test("old rows without uploadedBy fall back to the reporter name", () => {
    as("analyst1");
    const old = put({ ...surveys().find((s) => s.id === "sv08")!, uploadedBy: undefined, reporter: "Analyst (demo)" });
    expect(() => reviewSurvey(old.id, "Approved", "")).toThrow(/uploaded or edited/);
  });
  test("unknown decision is refused and remarks are capped at 500", () => {
    as("analyst1");
    expect(() => reviewSurvey("sv08", "Official" as never, "")).toThrow(/decision/i);
    reviewSurvey("sv08", "Approved", "x".repeat(900));
    expect(surveys().find((s) => s.id === "sv08")!.review!.remarks).toHaveLength(500);
  });
});

describe("Draft box editing", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const sv08 = () => surveys().find((s) => s.id === "sv08")!;
  test("PAMO opens Draft: status Editing, demo frames saved, logged", () => {
    as("pamo1");
    openDraft("sv08");
    expect(sv08().status).toBe("Editing");
    expect(sv08().frames).toHaveLength(13);
    expect(auditLog()[0]).toMatchObject({ action: "Draft opened", target: "sv08" });
  });
  test("adding and removing boxes recounts the segment and survey, records the editor, logs remarks", () => {
    as("pamo1");
    openDraft("sv08");
    editBox("sv08", 1, { add: { x: 10, y: 10, w: 10, h: 10 } }, "missed one");
    expect(sv08().segments![1]).toBe(1);
    expect(sv08().cots).toBe(10);
    editBox("sv08", 0, { remove: 0 }, "");
    expect(sv08().segments![0]).toBe(0);
    expect(sv08().cots).toBe(9);
    expect(sv08().editedBy).toEqual(["pamo1"]);
    expect(auditLog()[1]).toMatchObject({ action: "Box added", target: "sv08", details: "frame 2: missed one" });
    expect(auditLog()[0]).toMatchObject({ action: "Box removed", details: "frame 1" });
  });
  test("an analyst who edited cannot approve; finishing returns it to Pending Review", () => {
    as("analyst1");
    openDraft("sv08");
    editBox("sv08", 0, { remove: 0 }, "");
    finishDraft("sv08");
    expect(sv08().status).toBe("Pending Review");
    expect(() => reviewSurvey("sv08", "Approved", "")).toThrow(/uploaded or edited/);
  });
  test("only active PAMO or analyst, only on surveys waiting for review, only valid boxes", () => {
    for (const u of ["admin1", "volunteer1", "nobody"]) { as(u); expect(() => openDraft("sv08")).toThrow(/PAMO or analyst/); }
    as("pamo1");
    expect(() => openDraft("sv01")).toThrow(/not waiting/);
    expect(() => editBox("sv08", 0, { remove: 0 }, "")).toThrow(/Open Draft first/);
    openDraft("sv08");
    expect(() => editBox("sv08", 99, { remove: 0 }, "")).toThrow(/frame/i);
    expect(() => editBox("sv08", 1, { remove: 0 }, "")).toThrow(/box/i);
    expect(() => editBox("sv08", 0, { add: { x: 95, y: 10, w: 10, h: 10 } }, "")).toThrow(/box/i);
  });
});

test("Draft edits keep a leftover count outside the segments", () => {
  localStorage.setItem("cw_user", "pamo1");
  const s = put({ ...surveys().find((x) => x.id === "sv08")!, cots: 12, uploadedBy: "pamo1" });
  openDraft(s.id);
  editBox(s.id, 0, { remove: 0 }, "");
  expect(surveys().find((x) => x.id === s.id)!.cots).toBe(11);
});

describe("admin password reset", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const id = (n: string) => users().find((u) => u.username === n)!.id;
  test("admin resets: old password stops working, temp works once with a forced change, logged without the password", async () => {
    as("admin1");
    const temp = await resetPassword(id("pamo1"));
    expect(temp).toMatch(/^[A-Za-z0-9]{12}$/);
    expect((await authenticate("pamo1", "pamo-pass")).ok).toBe(false);
    const r = await authenticate("pamo1", temp);
    expect(r.ok && r.user.mustChange).toBe(true);
    expect(auditLog()[0]).toMatchObject({ user: "admin1", action: "Password reset", target: "pamo1" });
    expect(JSON.stringify(auditLog())).not.toContain(temp);
  });
  test("only an active admin, never on their own account, only active or deactivated accounts", async () => {
    as("pamo1");
    await expect(resetPassword(id("analyst1"))).rejects.toThrow(/administrator/);
    as("admin1");
    await expect(resetPassword(id("admin1"))).rejects.toThrow(/own/);
    await expect(resetPassword(id("maria.santos"))).rejects.toThrow(/active or deactivated/);
    await expect(resetPassword("nope")).rejects.toThrow(/not found/);
  });
});

describe("survey reports (D1: made at approval)", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const one = (id: string) => surveys().find((s) => s.id === id)!;
  test("approving tier A makes the report and Official in one step, with one audit entry", () => {
    as("analyst1");
    const before = auditLog().length;
    reviewSurvey("sv08", "Approved", "");
    expect(one("sv08").status).toBe("Official");
    expect(one("sv08").report).toMatchObject({ by: "analyst1", at: one("sv08").review!.at });
    expect(one("sv08").report!.rows!.find(([k]) => k === "Verification")![1]).toBe("Official");
    expect(auditLog()).toHaveLength(before + 1);
    expect(auditLog()[0]).toMatchObject({ action: "Survey approved", target: "sv08", details: "Official, report generated" });
  });
  test("tier B and C stay Approved (unverified) but get their report at approval", () => {
    as("analyst1");
    reviewSurvey("sv10", "Approved", "");
    expect(one("sv10").status).toBe("Approved");
    expect(one("sv10").report!.rows!.find(([k]) => k === "Verification")![1]).toBe("Approved, unverified (tier B)");
    const c = put({ ...one("sv08"), tier: "C", segments: undefined, areaM2: undefined });
    reviewSurvey(c.id, "Approved", "");
    expect(one(c.id).status).toBe("Approved");
    expect(one(c.id).report).toBeTruthy();
  });
  test("a rejected survey has no report", () => {
    as("analyst1");
    reviewSurvey("sv08", "Rejected", "Too dark.");
    expect(one("sv08").status).toBe("Rejected");
    expect(one("sv08").report).toBeUndefined();
  });
  test.each(["Approved", "Rejected"] as const)("the review frames are removed when the survey is %s; counts stay (FR-16)", (decision) => {
    as("pamo1"); openDraft("sv08"); editBox("sv08", 1, { add: { x: 10, y: 10, w: 10, h: 10 } }, ""); finishDraft("sv08");
    expect(one("sv08").frames).toHaveLength(13);
    as("analyst1"); reviewSurvey("sv08", decision, "checked");
    expect(one("sv08").frames).toBeUndefined();
    expect(one("sv08").cots).toBe(10);
    expect(one("sv08").segments![1]).toBe(1);
  });
  test("old rows approved without a report get it at start-up; decided rows lose their frames", async () => {
    const legacy = { ...one("sv08"), status: "Approved", review: { by: "analyst2", at: "2026-12-09T01:00:00.000Z", decision: "Approved", remarks: "" }, frames: [] };
    localStorage.setItem("cw_surveys", JSON.stringify(surveys().map((s) => (s.id === "sv08" ? legacy : s.id === "sv06" ? { ...s, report: undefined } : s))));
    await initStore();
    expect(one("sv08")).toMatchObject({ status: "Official", report: { by: "analyst2", at: "2026-12-09T01:00:00.000Z" } });
    expect(one("sv08").frames).toBeUndefined();
    expect(one("sv06").status).toBe("Approved");
    expect(one("sv06").report!.rows).toBeTruthy();
    const again = JSON.stringify(surveys());
    await initStore();
    expect(JSON.stringify(surveys())).toBe(again);
  });
});

test("a report is a snapshot taken at approval: later settings changes do not alter it", () => {
  localStorage.setItem("cw_user", "analyst1");
  reviewSurvey("sv08", "Approved", "");
  const before = surveys().find((s) => s.id === "sv08")!.report!.rows!;
  saveSettings(withLimits({ ...AIMS_2024, name: "Stricter set" }, [0.05, 0.1, 0.5]));
  expect(surveys().find((s) => s.id === "sv08")!.report!.rows).toEqual(before);
  expect(before.find(([k]) => k === "Threshold set")![1]).toBe("AIMS (2024a): system default threshold set");
  expect(before.find(([k]) => k === "Level unit")![1]).toBe("COTS per tow");
});

describe("failed processing and Reprocess (UC-06)", () => {
  const one = (id: string) => surveys().find((s) => s.id === id)!;
  const uploaded = () => { signIn("volunteer1"); return addSurvey({ ...SURVEYS[0], status: "Uploaded", cots: 0, segments: undefined, areaM2: undefined }); };
  test("a failed stage sets Failed with the reason; Reprocess sends it back to Processing; both are logged", () => {
    const s = uploaded();
    simulateFailure(s.id, "Out of memory in detection.");
    expect(one(s.id)).toMatchObject({ status: "Failed", failure: { reason: "Out of memory in detection." } });
    expect(auditLog()[0]).toMatchObject({ user: "volunteer1", action: "Processing failed (demo)", target: s.id, details: "Out of memory in detection." });
    expect(() => simulateProcessing(s.id)).toThrow(/not waiting/);
    signIn("pamo1");
    reprocessSurvey(s.id);
    expect(one(s.id).status).toBe("Processing");
    expect(one(s.id).failure).toBeUndefined();
    expect(auditLog()[0]).toMatchObject({ user: "pamo1", action: "Survey reprocessed", target: s.id, details: "Out of memory in detection." });
    expect(() => reprocessSurvey(s.id)).toThrow(/Only a Failed survey/);
    simulateProcessing(s.id);
    expect(one(s.id).status).toBe("Pending Review");
  });
  test("PAMO, an analyst or the volunteer who uploaded it can reprocess (Table 33); only a queued survey can fail", () => {
    const s = uploaded();
    simulateFailure(s.id);
    for (const u of ["admin1", "nobody"]) { signIn(u); expect(() => reprocessSurvey(s.id)).toThrow(/PAMO, an analyst or the volunteer/); }
    // Another volunteer cannot reprocess it.
    localStorage.setItem("cw_users", JSON.stringify(users().map((u) => (u.username === "maria.santos" ? { ...u, status: "approved" } : u))));
    signIn("maria.santos"); expect(() => reprocessSurvey(s.id)).toThrow(/the volunteer who uploaded it/);
    expect(one(s.id).status).toBe("Failed");
    signIn("volunteer1");
    reprocessSurvey(s.id);
    expect(one(s.id).status).toBe("Processing");
    simulateFailure(s.id);
    signIn("analyst1");
    reprocessSurvey(s.id);
    expect(one(s.id).status).toBe("Processing");
    expect(() => simulateFailure("sv08")).toThrow(/not waiting/);
    signIn("maria.santos");
    expect(() => simulateFailure(s.id)).toThrow(/PAMO, an analyst or the volunteer/);
  });
  test("a new upload never carries a failure", () => {
    signIn("pamo1");
    const s = addSurvey({ ...SURVEYS[0], status: "Uploaded", failure: { reason: "x", at: "y" } });
    expect(s.failure).toBeUndefined();
  });
});

describe("area report", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  test("analyst generates and saves a snapshot, logged", () => {
    as("analyst1");
    const r = generateAreaReport("a2", "2026-11-01", "2026-12-31");
    expect(areaReports()[0].id).toBe(r.id);
    expect(auditLog()[0]).toMatchObject({ user: "analyst1", action: "Area report generated", target: "a2", details: "2026-11-01 to 2026-12-31, 2 surveys" });
  });
  test("only an active analyst; valid period; nothing saved when the area has no approved survey", () => {
    as("pamo1");
    expect(() => generateAreaReport("a2", "2026-11-01", "2026-12-31")).toThrow(/analyst/);
    as("analyst1");
    expect(() => generateAreaReport("a2", "2026-12-31", "2026-11-01")).toThrow(/period/i);
    expect(() => generateAreaReport("zz", "2026-11-01", "2026-12-31")).toThrow(/area/i);
    expect(() => generateAreaReport("a2", "2025-01-01", "2025-12-31")).toThrow(/no approved survey/i);
    expect(areaReports()).toHaveLength(0);
  });
});
test("area report refuses impossible dates", () => {
  localStorage.setItem("cw_user", "analyst1");
  expect(() => generateAreaReport("a2", "2026-11-01", "2026-13-45")).toThrow(/period/i);
});

describe("survey areas", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const sq: [number, number][] = [[5.9, 125.1], [5.9, 125.12], [5.92, 125.12], [5.92, 125.1]];
  const form = { name: "North reef", municipality: "Glan", depthMin: 3, depthMax: 12, note: "", status: "unpublished" as const, polygon: sq, announcement: "", opens: "", closes: "" };
  test("demo areas are there at the start", () => {
    expect(areas().map((a) => a.id)).toEqual(["a1", "a2", "a3", "a4", "a5", "a6"]);
  });
  test("admin creates and edits an area; position comes from the outline; logged", () => {
    as("admin1");
    const a = saveArea(form);
    expect(areas().find((x) => x.id === a.id)).toMatchObject({ name: "North reef", lat: 5.91, lng: 125.11, status: "unpublished" });
    expect(auditLog()[0]).toMatchObject({ action: "Area created", target: "North reef" });
    saveArea({ ...form, status: "open" }, a.id);
    expect(areas().find((x) => x.id === a.id)!.status).toBe("open");
    expect(auditLog()[0]).toMatchObject({ action: "Area updated", details: "status open" });
  });
  test("only an active admin; invalid forms are refused", () => {
    as("analyst1");
    expect(() => saveArea(form)).toThrow(/administrator/);
    as("admin1");
    expect(() => saveArea({ ...form, polygon: [] })).toThrow(/outline/i);
    expect(() => saveArea(form, "nope")).toThrow(/not found/);
  });
});
test("a survey can only be added to an Open area (UC-21)", () => {
  signIn("pamo1");
  expect(() => addSurvey({ ...SURVEYS[0], status: "Uploaded", areaId: "a6" })).toThrow(/not open/);
  expect(() => addSurvey({ ...SURVEYS[0], status: "Uploaded", areaId: "zz" })).toThrow(/not open/);
});

describe("height presets (UC-17)", () => {
  const as = (u: string) => localStorage.setItem("cw_user", u);
  const form = { name: "Tow height 3 m", heightM: 3, swathM: 4, swathRangeM: 0.2, laybackM: 8, calibratedOn: "2026-12-01", active: true };
  const gpx = { name: "t.gpx", points: 100, distanceM: 8000, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:30:00Z" };
  const upload = (presetId?: string, withGpx = true) => { as("pamo1"); return addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { presetId, secchiM: 8, visibilityM: 8, depthMin: 3, depthMax: 9, plannedSections: 5, crew: ["A"], sourceKind: "sbps", positionSource: "gpx", videos: [], ...(withGpx ? { gpx } : {}) } }); };
  test("admin creates and edits a preset; logged with its swath", () => {
    as("admin1");
    const p = savePreset({ ...form, name: " Tow height 3 m " });
    expect(presets().at(-1)).toEqual({ id: "p3", ...form });
    expect(auditLog()[0]).toMatchObject({ action: "Height preset created", target: "Tow height 3 m" });
    savePreset({ ...form, swathM: 4.4 }, p.id);
    expect(presets().length).toBe(3);
    expect(auditLog()[0]).toMatchObject({ action: "Height preset updated" });
    expect(auditLog()[0].details).toContain("swath 4.4 m");
  });
  test("only an active admin; invalid forms are refused", () => {
    as("analyst1");
    expect(() => savePreset(form)).toThrow(/administrator/);
    as("admin1");
    expect(() => savePreset({ ...form, swathM: 0 })).toThrow(/swath/i);
    expect(() => savePreset(form, "nope")).toThrow(/not found/);
  });
  test("a survey keeps the preset values it was uploaded with", () => {
    const s = upload("p1");
    as("admin1");
    savePreset({ ...form, name: "Renamed", swathM: 9 }, "p1");
    expect(surveys().find((x) => x.id === s.id)!.details!.preset).toMatchObject({ name: "Tow height 1.5 m", swathM: 2 });
  });
  test("tier A needs an active preset that exists and a GPX track; the system assigns the tier", () => {
    expect(upload("p1").tier).toBe("A");
    expect(() => upload("zz")).toThrow(/preset/);
    expect(upload().tier).not.toBe("A"); // no preset: computed, not refused
    expect(upload("p1", false).tier).not.toBe("A"); // no GPX
    as("admin1");
    savePreset({ ...form, active: false }, "p1");
    expect(() => upload("p1")).toThrow(/preset/);
  });
  test("start fresh leaves no presets", () => {
    startFresh();
    expect(presets()).toEqual([]);
  });
});

test("simulated processing moves an uploaded survey to Pending Review with a repeatable count", async () => {
  localStorage.setItem("cw_user", "pamo1");
  const s = addSurvey({ ...SURVEYS[0], status: "Uploaded", cots: 0, segments: undefined, areaM2: undefined, report: undefined });
  simulateProcessing(s.id);
  const a = surveys().find((x) => x.id === s.id)!;
  expect(a.status).toBe("Pending Review");
  expect(a.cots).toBe(a.segments!.reduce((x, y) => x + y, 0));
  expect(a.areaM2).toBe(a.segments!.length * 2000);
  expect(() => simulateProcessing(s.id)).toThrow(/not waiting/);
  expect(auditLog()[0].action).toBe("Processing finished (demo)");
});
test("restoreDemo brings back the demo set after Start fresh", async () => {
  startFresh();
  expect(surveys()).toEqual([]);
  await restoreDemo();
  expect(surveys().length).toBe(SURVEYS.length);
  expect(needsFirstAdmin()).toBe(false);
});
test("loadDemoData adds missing demo rows and keeps saved ones", () => {
  startFresh();
  localStorage.setItem("cw_surveys", JSON.stringify([{ ...SURVEYS[0], id: "sv99" }]));
  loadDemoData();
  expect(surveys().length).toBe(SURVEYS.length + 1);
  expect(areas().length).toBeGreaterThan(0);
  expect(presets().length).toBeGreaterThan(0);
  loadDemoData();
  expect(surveys().length).toBe(SURVEYS.length + 1);
});

describe("role guards", () => {
  const maria = () => users().find((u) => u.username === "maria.santos")!.id;
  test("setStatus and createStaff are refused for anyone but an active administrator", async () => {
    for (const u of ["pamo1", "analyst1", "volunteer1", "nobody"]) {
      signIn(u);
      expect(() => setStatus(maria(), "approved")).toThrow(/administrator/);
      await expect(createStaff(staff)).rejects.toThrow(/administrator/);
    }
    localStorage.removeItem("cw_user");
    expect(() => setStatus(maria(), "approved")).toThrow(/administrator/);
    expect(users().find((u) => u.id === maria())!.status).toBe("pending");
    expect(usernameTaken("juan.cruz")).toBe(false);
    expect(auditLog()).toEqual([]);
  });
  test("saveSettings and resetSettings are refused for anyone but an active analyst", () => {
    const mine = { ...AIMS_2024, name: "SBPS 2027" };
    signIn("analyst1"); saveSettings(mine);
    for (const u of ["admin1", "pamo1", "volunteer1", "nobody"]) {
      signIn(u);
      expect(() => saveSettings({ ...mine, name: "Other" })).toThrow(/analyst/);
      expect(() => resetSettings()).toThrow(/analyst/);
    }
    expect(getSettings().name).toBe("SBPS 2027");
  });
  test("simulateProcessing is refused for a volunteer who did not upload the survey, and for an administrator", () => {
    signIn("admin1"); setStatus(maria(), "approved");
    signIn("volunteer1");
    const s = addSurvey({ ...SURVEYS[0], status: "Uploaded" });
    for (const u of ["maria.santos", "admin1", "nobody"]) { signIn(u); expect(() => simulateProcessing(s.id)).toThrow(/PAMO, an analyst or the volunteer/); }
    expect(surveys().find((x) => x.id === s.id)!.status).toBe("Uploaded");
    signIn("volunteer1");
    simulateProcessing(s.id);
    expect(surveys().find((x) => x.id === s.id)!.status).toBe("Pending Review");
  });
  test("addSurvey refuses any status but Created or Uploaded and records the signed-in user as uploader", () => {
    signIn("pamo1");
    for (const status of ["Official", "Pending Review", "Approved"] as const) expect(() => addSurvey({ ...SURVEYS[0], status })).toThrow(/Created or Uploaded/);
    const s = addSurvey({ ...SURVEYS[0], status: "Uploaded", uploadedBy: "analyst1" });
    expect(s.uploadedBy).toBe("pamo1");
    expect(auditLog()[0]).toMatchObject({ user: "pamo1", action: "Survey created", target: s.id });
  });
  test("register refuses an invalid form and saves nothing", async () => {
    const before = users().length;
    await expect(register({ ...good, location: "" })).rejects.toThrow(/invalid/);
    await expect(register({ ...good, confirm: "different1" })).rejects.toThrow(/invalid/);
    expect(users()).toHaveLength(before);
  });
  test("a damaged surveys value reads as an empty list", () => {
    localStorage.setItem("cw_surveys", "{not json");
    expect(surveys()).toEqual([]);
  });
  test("the store assigns the tier and saves the automatic-check flags; caller flags are dropped (3.4.3, FR-24)", () => {
    signIn("pamo1");
    const base = { depthM: 6, crew: [], sourceKind: "sbps" as const, videos: [] };
    const short = addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { ...base, positionSource: "length", pathSource: "length", pathLengthM: 80, flags: ["made up"] } });
    expect(short.tier).toBe("C");
    expect(short.details!.flags).toEqual(["Path of 80 m is shorter than the 100 m minimum for tier B: kept at tier C"]);
    const out = addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { ...base, depthM: 40, endPoint: [7, 126], positionSource: "length", pathLengthM: 300 } });
    expect(out).toMatchObject({ tier: "B", status: "Uploaded" }); // saved, not refused
    expect(out.details!.flags).toEqual(["Depth of 40 m is outside the area's depth range (3 to 12 m)", "End point lies outside the area polygon"]);
    // A public report from a staff account is not from a trained contributor: never tier A, even with a track and preset.
    const pub = addSurvey({ ...SURVEYS[0], status: "Uploaded", source: "public", details: { ...SURVEYS[0].details!, sourceKind: "public" } });
    expect(pub.tier).toBe("C");
    expect(pub.details!.flags).toEqual(["Not from a trained account: kept at tier C"]);
    expect(addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { ...SURVEYS[0].details!, filmedMethod: "scuba" } }).tier).toBe("A"); // D6
  });
  test("40 planned sections of 100 m² make 2 tow segments (4,000 m²)", () => {
    signIn("pamo1");
    const gpx = { name: "t.gpx", points: 100, distanceM: 8000, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:30:00Z" };
    const s = addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { presetId: "p1", depthMin: 3, depthMax: 9, plannedSections: 40, crew: ["A"], sourceKind: "sbps", positionSource: "gpx", videos: [], gpx } });
    expect(s.tier).toBe("A");
    simulateProcessing(s.id);
    const done = surveys().find((x) => x.id === s.id)!;
    expect(done.segments).toHaveLength(2);
    expect(done.areaM2).toBe(4000);
  });
});
