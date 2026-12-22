import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Waves, LogIn, UserPlus, CircleCheck, Clock } from "lucide-react";
import { useAuth } from "../auth";
import { DEMO_LOGINS } from "../data/seed";
import { restoreDemo, startFresh } from "../store";
import { BRAND } from "../branding";
import PhotoHero from "../PhotoHero";
import { register, usernameTaken } from "../store";
import { validateRegistration, type FormErrors, type RegisterForm } from "../logic/register";

const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3";
const primary = "flex w-full items-center justify-center gap-2 rounded-lg bg-brand font-medium text-white hover:bg-brand-dark";

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label className="block text-sm font-medium">{label}{children}{error && <span role="alert" className="mt-1 block text-sm font-normal text-red-700">{error}</span>}</label>;
}

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState<"in" | "up">(new URLSearchParams(location.search).get("tab") === "register" ? "up" : "in");
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState("");
  const [f, setF] = useState<RegisterForm>({ name: "", email: "", org: "", location: "", username: "", password: "", confirm: "" });
  const [errs, setErrs] = useState<FormErrors>({}); const [sent, setSent] = useState<string | null>(null);
  const set = (k: keyof RegisterForm) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submitIn = async (e: FormEvent) => {
    e.preventDefault();
    const r = await login(u, p);
    if (r.ok) return nav("/");
    setErr(r.reason === "pending" ? "Your account is waiting for approval by the office administrator."
      : r.reason === "rejected" ? "This account request was not approved. Contact your office administrator."
      : r.reason === "deactivated" ? "This account is deactivated. Ask an administrator." : "Wrong username or password.");
  };
  const submitUp = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateRegistration(f, usernameTaken);
    setErrs(v);
    if (Object.keys(v).length) return;
    await register(f);
    setSent(f.username.trim());
  };
  const tabCls = (on: boolean) => `flex-1 rounded-md text-sm font-medium ${on ? "bg-white shadow-sm" : "text-muted hover:text-ink"}`;

  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="relative hidden flex-col overflow-hidden bg-brand-dark p-12 text-white [text-shadow:0_1px_8px_#0007] md:flex">
        <PhotoHero />
        <div className="relative flex items-center gap-2 text-xl font-semibold"><Waves aria-hidden /> {BRAND.app}</div>
        <div className="relative mt-10">
          <h1 className="text-4xl font-semibold leading-tight">{BRAND.headline}</h1>
          <p className="mt-4 max-w-md text-white/90">{BRAND.blurb}</p>
          <p className="mt-6 inline-block rounded-md border border-white/30 bg-black/30 px-3 py-1 text-sm text-white backdrop-blur">Defense prototype · all data shown is demo data</p>
          <p className="mt-3 text-sm text-white/70">{BRAND.developedWith}</p>
        </div>
      </section>

      <section className="flex items-center justify-center overflow-y-auto p-6">
        <div className="w-full max-w-sm space-y-4">
          {/* Phones hide the photo panel, so the name and purpose go here instead. */}
          <div className="space-y-1 pb-2 md:hidden">
            <div className="flex items-center gap-2 text-lg font-semibold text-brand"><Waves aria-hidden /> {BRAND.app}</div>
            <h1 className="text-sm text-muted">{BRAND.headline}</h1>
          </div>
          {sent ? (
            <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6">
              <CircleCheck className="text-brand" size={32} aria-hidden />
              <h2 className="text-xl font-semibold">Request sent</h2>
              <p className="text-sm text-muted">Your account <b className="text-ink">{sent}</b> is now <b className="text-ink">pending approval</b>. The office administrator will review it. You can sign in after it is approved.</p>
              <p className="flex items-center gap-2 text-sm text-muted"><Clock size={16} aria-hidden /> You can submit reports only after approval.</p>
              <button className={primary} onClick={() => { setSent(null); setTab("in"); setU(sent); setP(""); }}>Back to sign in</button>
            </div>
          ) : (<>
            <div role="tablist" className="flex gap-1 rounded-lg bg-slate-200/70 p-1">
              <button role="tab" aria-selected={tab === "in"} className={tabCls(tab === "in")} onClick={() => setTab("in")}>Sign in</button>
              <button role="tab" aria-selected={tab === "up"} className={tabCls(tab === "up")} onClick={() => setTab("up")}>Create account</button>
            </div>

            {tab === "in" ? (
              <form onSubmit={submitIn} className="space-y-4">
                <h2 className="text-2xl font-semibold">Welcome back</h2>
                <Field label="Username"><input className={input} value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" /></Field>
                <Field label="Password"><input type="password" className={input} value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></Field>
                {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
                <button className={primary}><LogIn size={18} aria-hidden /> Sign in</button>
                <p className="text-sm text-muted">No account? <button type="button" className="min-h-0 font-medium text-brand underline" onClick={() => setTab("up")}>Create one</button></p>
              </form>
            ) : (
              <form onSubmit={submitUp} className="space-y-3" noValidate>
                <h2 className="text-2xl font-semibold">Create an account</h2>
                <p className="text-sm text-muted">For volunteers and community reporters. The office administrator approves every account before it can submit reports.</p>
                <Field label="Full name" error={errs.name}><input className={input} value={f.name} onChange={set("name")} autoComplete="name" /></Field>
                <Field label="Email" error={errs.email}><input type="email" className={input} value={f.email} onChange={set("email")} autoComplete="email" /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Organization" error={errs.org}><input className={input} value={f.org} onChange={set("org")} placeholder="or Independent" /></Field>
                  <Field label="Municipality / barangay" error={errs.location}><input className={input} value={f.location} onChange={set("location")} /></Field>
                </div>
                <Field label="Username" error={errs.username}><input className={input} value={f.username} onChange={set("username")} autoComplete="username" /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Password" error={errs.password}><input type="password" className={input} value={f.password} onChange={set("password")} autoComplete="new-password" /></Field>
                  <Field label="Confirm password" error={errs.confirm}><input type="password" className={input} value={f.confirm} onChange={set("confirm")} autoComplete="new-password" /></Field>
                </div>
                <button className={primary}><UserPlus size={18} aria-hidden /> Request account</button>
              </form>
            )}

            {tab === "in" && (
              <div className="rounded-xl border border-dashed border-slate-300 p-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Demo accounts, tap to fill</p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_LOGINS.map((a) => (
                    <button type="button" key={a.username} onClick={() => { setU(a.username); setP(a.password); setErr(""); }}
                      className="rounded-lg border border-slate-300 bg-white px-2 text-sm hover:bg-slate-50">{a.label}</button>
                  ))}
                </div>
                <button type="button" className="mt-3 text-xs text-muted underline"
                  onClick={() => { if (confirm("Remove all demo accounts and surveys from this browser and start with an empty system?")) { startFresh(); location.assign(import.meta.env.BASE_URL); } }}>
                  Start fresh (no demo data)</button>
                <button type="button" className="ml-4 mt-3 text-xs text-muted underline"
                  onClick={async () => { if (confirm("Put back the demo accounts and surveys? Changes made in this browser are lost.")) { await restoreDemo(); location.assign(import.meta.env.BASE_URL); } }}>
                  Restore demo data</button>
              </div>
            )}
          </>)}
        </div>
      </section>
    </main>
  );
}
