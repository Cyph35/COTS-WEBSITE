import { SEED_USERS, SURVEYS, type AccountStatus, type Role, type Survey, type User } from "./data/seed";
import type { RegisterForm } from "./logic/register";

// shortcut: browser-only store (localStorage) and client-side SHA-256, because the real backend is a separate project.
// Upgrade: server API with salted slow hashing (argon2/bcrypt); this file is the only place that touches accounts.
const KEY = "cw_users";
const sha256 = async (t: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cotswatch:" + t)))].map((b) => b.toString(16).padStart(2, "0")).join("");

export const users = (): User[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
const save = (u: User[]) => localStorage.setItem(KEY, JSON.stringify(u));
export const usernameTaken = (n: string) => users().some((u) => u.username.toLowerCase() === n.trim().toLowerCase());
export const resetDemo = () => { localStorage.removeItem(KEY); localStorage.removeItem("cw_surveys"); localStorage.removeItem("cw_user"); };

const SKEY = "cw_surveys";
export const surveys = (): Survey[] => JSON.parse(localStorage.getItem(SKEY) ?? "[]");
export function addSurvey(s: Omit<Survey, "id">): Survey {
  const list = surveys();
  const n = list.reduce((m, x) => Math.max(m, Number(x.id.slice(2)) || 0), 0) + 1;
  const row = { ...s, id: `sv${String(n).padStart(2, "0")}` };
  localStorage.setItem(SKEY, JSON.stringify([...list, row]));
  return row;
}

export async function initStore() {
  if (!localStorage.getItem(SKEY)) localStorage.setItem(SKEY, JSON.stringify(SURVEYS));
  if (localStorage.getItem(KEY)) return;
  save(await Promise.all(SEED_USERS.map(async ({ password, ...s }, i) => ({ ...s, id: `u${i + 1}`, passHash: await sha256(password) }))));
}

export async function register(f: RegisterForm): Promise<User> {
  const list = users();
  if (usernameTaken(f.username)) throw new Error("username taken");
  const u: User = { id: `u${list.length + 1}`, username: f.username.trim(), passHash: await sha256(f.password), name: f.name.trim(), email: f.email.trim(),
    role: "volunteer" as Role, org: f.org.trim(), location: f.location.trim(), status: "pending", trained: false, createdAt: new Date().toISOString().slice(0, 10) };
  save([...list, u]);
  return u;
}

// shortcut: demo-only enforcement (browser storage can be edited); the real backend must repeat these checks with the caller's role.
const NEXT: Record<AccountStatus, AccountStatus[]> = { pending: ["approved", "rejected"], approved: ["deactivated"], deactivated: ["approved"], rejected: [] };
// Accounts are never deleted, only deactivated. The last active admin cannot be switched off, or nobody could manage accounts.
export function setStatus(id: string, status: AccountStatus) {
  const list = users(), u = list.find((x) => x.id === id);
  if (!u) throw new Error("no such account");
  if (!NEXT[u.status].includes(status)) throw new Error(`${u.status} to ${status} not allowed`);
  if (status !== "approved" && isLastAdmin(u, list)) throw new Error("last active admin");
  save(list.map((x) => (x.id === id ? { ...x, status } : x)));
}
export const isLastAdmin = (u: User, list = users()) => u.role === "admin" && u.status === "approved" && list.filter((x) => x.role === "admin" && x.status === "approved").length === 1;

export type AuthResult = { ok: true; user: User } | { ok: false; reason: "wrong" | Exclude<AccountStatus, "approved"> };
export async function authenticate(username: string, password: string): Promise<AuthResult> {
  const u = users().find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
  if (!u || u.passHash !== (await sha256(password))) return { ok: false, reason: "wrong" };
  if (u.status !== "approved") return { ok: false, reason: u.status };
  return { ok: true, user: u };
}
