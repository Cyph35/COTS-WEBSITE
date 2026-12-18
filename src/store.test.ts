import { authenticate, initStore, register, setStatus, usernameTaken, users } from "./store";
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
