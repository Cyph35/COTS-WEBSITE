import { authenticate, initStore, register, usernameTaken } from "./store";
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
