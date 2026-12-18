import { authenticate, changePassword, createFirstAdmin, createStaff, getSettings, initStore, needsFirstAdmin, register, resetSettings, saveSettings, setStatus, startFresh, usernameTaken, users } from "./store";
import { AIMS_2024 } from "./logic/levels";
import { validateRegistration } from "./logic/register";

const good = { name: "Ana Reyes", email: "ana@example.org", org: "Independent", location: "Glan", username: "ana.reyes", password: "longenough1", confirm: "longenough1" };
beforeEach(async () => { localStorage.clear(); await initStore(); });

test("validation catches each bad field", () => {
  const e = validateRegistration({ ...good, name: "A", email: "x", username: "a b", password: "short", confirm: "other" }, () => false);
  expect(Object.keys(e).sort()).toEqual(["confirm", "email", "name", "password", "username"]);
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
  const id = users().find((u) => u.username === "pamo1")!.id;
  setStatus(id, "deactivated");
  expect(await authenticate("pamo1", "pamo-pass")).toEqual({ ok: false, reason: "deactivated" });
  setStatus(id, "approved");
  expect((await authenticate("pamo1", "pamo-pass")).ok).toBe(true);
});
test("the last active admin cannot be deactivated or rejected", () => {
  const id = users().find((u) => u.role === "admin")!.id;
  expect(() => setStatus(id, "deactivated")).toThrow(/last active admin/);
  expect(() => setStatus(id, "rejected")).toThrow(/not allowed/);
  expect(users().find((u) => u.id === id)!.status).toBe("approved");
});
test("setStatus only allows the four account transitions", () => {
  const id = users().find((u) => u.username === "maria.santos")!.id;
  expect(() => setStatus(id, "deactivated")).toThrow(/not allowed/);
  setStatus(id, "rejected");
  expect(() => setStatus(id, "approved")).toThrow(/not allowed/);
});
test("with two active admins one can be deactivated, then the other is the last", () => {
  const list = users(), a1 = list.find((u) => u.role === "admin")!;
  localStorage.setItem("cw_users", JSON.stringify([...list, { ...a1, id: "u99", username: "admin2" }]));
  setStatus("u99", "deactivated");
  expect(() => setStatus(a1.id, "deactivated")).toThrow(/last active admin/);
});
const staff = { name: "Juan Cruz", email: "juan@example.org", org: "PAMO", location: "Alabel", username: "juan.cruz", role: "analyst" as const };
test("createStaff makes an active account that must change its random temporary password", async () => {
  const { user, tempPassword } = await createStaff(staff);
  expect(tempPassword).toMatch(/^[A-Za-z0-9]{12}$/);
  expect(user).toMatchObject({ role: "analyst", status: "approved", mustChange: true });
  expect(JSON.stringify(users())).not.toContain(tempPassword);
  expect((await authenticate("juan.cruz", tempPassword)).ok).toBe(true);
  await expect(createStaff(staff)).rejects.toThrow(/taken/);
  await expect(createStaff({ ...staff, username: "x2", role: "volunteer" as never })).rejects.toThrow(/role/);
});
test("changePassword checks the old one, refuses the same, and clears mustChange", async () => {
  const { user, tempPassword } = await createStaff(staff);
  await expect(changePassword(user.id, "wrong", "newpass123")).rejects.toThrow(/current/);
  await expect(changePassword(user.id, tempPassword, tempPassword)).rejects.toThrow(/different/);
  await changePassword(user.id, tempPassword, "newpass123");
  expect(users().find((u) => u.id === user.id)!.mustChange).toBe(false);
  expect((await authenticate("juan.cruz", "newpass123")).ok).toBe(true);
});
test("two quick createStaff calls with one username make one account", async () => {
  const r = await Promise.allSettled([createStaff(staff), createStaff(staff)]);
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(users().filter((u) => u.username === "juan.cruz")).toHaveLength(1);
  await expect(createStaff({ ...staff, username: "bad name" })).rejects.toThrow(/username/);
});
test("a deactivated user cannot change the password", async () => {
  const { user, tempPassword } = await createStaff(staff);
  setStatus(user.id, "deactivated");
  await expect(changePassword(user.id, tempPassword, "newpass123")).rejects.toThrow(/not active/);
});
const first = { name: "Office Head", email: "head@example.org", org: "PAMO", location: "Alabel", username: "head", password: "headpass1", confirm: "headpass1" };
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
  expect(getSettings()).toEqual(AIMS_2024);
  const mine = { ...AIMS_2024, name: "SBPS 2027", limits: [0.11, 0.22, 1] as [number, number, number] };
  saveSettings(mine);
  expect(getSettings()).toEqual(mine);
  expect(() => saveSettings({ ...mine, minSites: 3 })).toThrow(/invalid/);
  expect(getSettings().minSites).toBe(5);
  resetSettings();
  expect(getSettings()).toEqual(AIMS_2024);
});
