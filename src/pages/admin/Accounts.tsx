import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth";
import type { AccountStatus, Role, User } from "../../data/seed";
import { validateRegistration, type FormErrors } from "../../logic/register";
import { ROLE_LABEL } from "../../nav";
import { resetPassword, createStaff, isLastAdmin, setStatus, setTrained, usernameTaken, users, type StaffForm } from "../../store";
import { Field, inputCls } from "../../ui";

const EMPTY: StaffForm = { name: "", email: "", org: "", location: "", username: "", role: "pamo" };

const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";
const btn = "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50";
const STATUS_LABEL: Record<AccountStatus, string> = { pending: "Pending approval", approved: "Active", rejected: "Not approved", deactivated: "Deactivated" };
const VERB: Partial<Record<AccountStatus, string>> = { approved: "Approve", rejected: "Reject", deactivated: "Deactivate" };

export default function Accounts() {
  const me = useAuth().user;
  const [list, setList] = useState(users);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const act = (u: User, s: AccountStatus) => {
    try { setStatus(u.id, s); setMsg({ ok: true, text: `${u.name} is now ${STATUS_LABEL[s].toLowerCase()}.` }); }
    catch { setMsg({ ok: false, text: `${u.name} was changed elsewhere. The list is refreshed; check it and try again.` }); }
    setList(users());
  };
  const train = (u: User) => {
    try { setTrained(u.id, !u.trained); setMsg({ ok: true, text: `${u.name} is ${u.trained ? "no longer" : "now"} marked as trained.` }); }
    catch (x) { setMsg({ ok: false, text: (x as Error).message }); }
    setList(users());
  };
  const [adding, setAdding] = useState(false);
  const [issued, setIssued] = useState<{ username: string; password: string; reset?: boolean } | null>(null);
  const [f, setF] = useState<StaffForm>(EMPTY);
  const [errs, setErrs] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const upd = (k: keyof StaffForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const create = async (e: FormEvent) => {
    e.preventDefault();
    // Same field rules as self-registration; the password fields are not part of this form, so they are filled to pass.
    const v = validateRegistration({ ...f, password: "x".repeat(8), confirm: "x".repeat(8) }, usernameTaken);
    setErrs(v);
    if (Object.keys(v).length || busy) return;
    setBusy(true);
    try { const { user, tempPassword } = await createStaff(f); setAdding(false); setIssued({ username: user.username, password: tempPassword }); }
    catch (x) { setErrs({ username: /taken/.test(String(x)) ? "That username is already used." : "Could not create the account. Try again." }); }
    setBusy(false); setList(users());
  };
  const button = (u: User, s: AccountStatus, label = VERB[s]!) => <button className={btn} aria-label={`${label} ${u.name}`} onClick={() => act(u, s)}>{label}</button>;
  const reset = async (u: User) => {
    if (!window.confirm(`Reset the password of ${u.name}? Their current password stops working.`)) return;
    try { setIssued({ username: u.username, password: await resetPassword(u.id), reset: true }); setList(users()); }
    catch (x) { window.alert((x as Error).message); setList(users()); }
  };
  const resetBtn = (u: User) => <button className={btn} aria-label={`Reset password for ${u.name}`} onClick={() => reset(u)}>Reset password</button>;
  const actions = (u: User) => {
    if (u.id === me?.id) return <span className="text-xs text-muted">Your account</span>;
    if (u.status === "pending") return <>{button(u, "approved")} {button(u, "rejected")}</>;
    if (u.status === "deactivated") return <>{button(u, "approved", "Reactivate")} {resetBtn(u)}</>;
    if (u.status === "approved") return <>{isLastAdmin(u, list) ? <span className="text-xs text-muted">Last active administrator; cannot be deactivated</span> : button(u, "deactivated")} {resetBtn(u)}
      {u.role === "volunteer" && <> <button className={btn} aria-label={u.trained ? `Remove trained mark: ${u.name}` : `Mark as trained: ${u.name}`} onClick={() => train(u)}>{u.trained ? "Remove trained mark" : "Mark as trained"}</button></>}</>;
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Accounts</h1>
        <p className="mt-0.5 text-sm text-muted">Accounts are never deleted. Deactivated accounts cannot sign in and can be reactivated.</p></div>
      {issued ? (
        <section role="status" className="card space-y-2 border-amber-300 bg-amber-50 p-5" aria-label="Temporary password">
          <h2 className="font-semibold">{issued.reset ? `Password for ${issued.username} reset` : `Account ${issued.username} created`}</h2>
          <p className="text-sm">Give this temporary password to the user privately. It is shown only now; they must change it at {issued.reset ? "next" : "first"} sign-in.</p>
          <code data-testid="temp-password" className="block w-fit rounded bg-white px-3 py-1.5 font-mono text-lg tracking-wider">{issued.password}</code>
          <button className={btn} onClick={() => setIssued(null)}>Done</button>
        </section>
      ) : adding ? (
        <form onSubmit={create} noValidate className="card grid gap-4 p-5 sm:grid-cols-2" aria-label="Add staff account">
          <Field label="Full name" error={errs.name}><input autoFocus className={`${inputCls} h-9`} value={f.name} onChange={upd("name")} /></Field>
          <Field label="Email" error={errs.email}><input type="email" className={`${inputCls} h-9`} value={f.email} onChange={upd("email")} /></Field>
          <Field label="Organization" error={errs.org}><input className={`${inputCls} h-9`} value={f.org} onChange={upd("org")} /></Field>
          <Field label="Municipality" error={errs.location}><input className={`${inputCls} h-9`} value={f.location} onChange={upd("location")} /></Field>
          <Field label="Username" error={errs.username}><input autoComplete="off" className={`${inputCls} h-9`} value={f.username} onChange={upd("username")} /></Field>
          <Field label="Role"><select className={`${inputCls} h-9`} value={f.role} onChange={upd("role")}>
            {(["pamo", "analyst", "admin"] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">Create account</button>
            <button type="button" className={btn} onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      ) : <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={() => { setF(EMPTY); setErrs({}); setAdding(true); }}>Add staff account</button>}
      <div role={msg && !msg.ok ? "alert" : "status"} className={msg ? `text-sm ${msg.ok ? "text-muted" : "text-red-700"}` : "sr-only"}>{msg?.text}</div>
      <section className="card overflow-x-auto">
        <table aria-label="Accounts" className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr>{["Name", "Username", "Role", "Organisation", "Status", "Created", "Actions"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {list.map((u) => (<tr key={u.id} className="hover:bg-slate-50">
              <td className={`${td} font-medium`}>{u.name}</td><td className={td}>{u.username}</td><td className={td}>{ROLE_LABEL[u.role]}{u.role === "volunteer" && u.trained && <span className="text-muted"> · trained</span>}</td>
              <td className={td}>{u.org}</td><td className={td}>{STATUS_LABEL[u.status]}</td><td className={td}>{u.createdAt}</td><td className={td}>{actions(u)}</td></tr>))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
