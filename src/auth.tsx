import { createContext, useContext, useState, type ReactNode } from "react";
import type { User } from "./data/seed";
import { authenticate, users, type AuthResult } from "./store";

type Ctx = { user: User | null; login: (u: string, p: string) => Promise<AuthResult>; logout: () => void };
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const n = localStorage.getItem("cw_user");
    return users().find((a) => a.username === n && a.status === "approved") ?? null;
  });
  const login = async (u: string, p: string) => {
    const r = await authenticate(u, p);
    if (r.ok) { localStorage.setItem("cw_user", r.user.username); setUser(r.user); }
    return r;
  };
  const logout = () => { localStorage.removeItem("cw_user"); setUser(null); };
  return <AuthCtx value={{ user, login, logout }}>{children}</AuthCtx>;
}
