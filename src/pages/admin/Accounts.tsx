import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth";
import type { AccountStatus, Role, User } from "../../data/seed";
import { validateIdentity, type FormErrors } from "../../logic/register";
import { ROLE_LABEL } from "../../nav";
import { resetPassword, createStaff, isLastAdmin, setStatus, setTrained, updateAccount, usernameTaken, users, type StaffForm } from "../../store";
import { Field, inputCls } from "../../ui";

const EMPTY: StaffForm = { name: "", username: "", role: "pamo" };
const ROLES: Role[] = ["pamo", "analyst", "volunteer", "admin"];

const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";
const btn = "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50";
const STATUS_LABEL: Record<AccountStatus, string> = { pending: "Pending approval", approved: "Active", rejected: "Not approved", deactivated: "Deactivated" };
const VERB: Partial<Record<AccountStatus, string>> = { approved: "Approve", rejected: "Reject", deactivated: "Deactivate" };

export default function Accounts() {
  const me = useAuth().user;
  const [list, setList] = useState(users);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const act = (u: User, s: AccountStatus, reason?: string) => {
    try { setStatus(u.id, s, reason); setMsg({ ok: true, text: `${u.name} is now ${STATUS_LABEL[s].toLowerCase()}.` }); }
    catch { setMsg({ ok: false, text: `${u.name} was changed elsewhere. The list is refreshed; check it and try again.` }); }
    setList(users());
  };
  const train = (u: User) => {
    try { setTrained(u.id, !u.trained); setMsg({ ok: true, text: `${u.name} is ${u.trained ? "no longer" : "now"} marked as trained.` }); }
    catch (x) { setMsg({ ok: false, text: (x as Error).message }); }
    setList(users());
  };
  // UC-19: a rejection needs a reason, which is stored and shown in the list.
  const reject = (u: User) => {
    const r = window.prompt(`Why is the request of ${u.name} rejected? The reason is stored with the decision.`);
    if (r === null) return;
    if (!r.trim()) return setMsg({ ok: false, text: "Enter a reason to reject the request. Nothing was changed." });
    act(u, "rejected", r);
  };
  // null: no form; "add": new account; a User: edit that account's full name and role (UC-15).
  const [form, setForm] = useState<"add" | User | null>(null);
  const editing = form && form !== "add" ? form : null;
  const [issued, setIssued] = useState<{ username: string; password: string; reset?: boolean } | null>(null);
  const [f, setF] = useState<StaffForm>(EMPTY);
  const [errs, setErrs] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const upd = (k: keyof StaffForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (editing) {
      try { updateAccount(editing.id, f); setForm(null); setMsg({ ok: true, text: `${f.name.trim()} is saved.` }); }
      catch (x) { setErrs({ name: /last active admin/.test(String(x)) ? "The last active administrator must keep the Administrator role." : (x as Error).message }); }
      return setList(users());
    }
    // Same name and username rules as self-registration.
    const v = validateIdentity(f, usernameTaken);
    setErrs(v);
    if (Object.keys(v).length || busy) return;
    setBusy(true);
    try { const { user, tempPassword } = await createStaff(f); setForm(null); setIssued({ username: user.username, password: tempPassword }); }
    catch (x) { setErrs({ username: /taken/.test(String(x)) ? "That username is already used." : "Could not create the account. Try again." }); }
    setBusy(false); setList(users());
  };
  const button = (u: User, s: AccountStatus, label = VERB[s]!) => <button className={btn} aria-label={`${label} ${u.name}`} onClick={() => (s === "rejected" ? reject(u) : act(u, s))}>{label}</button>;
  const editBtn = (u: User) => <button className={btn} aria-label={`Edit ${u.name}`} onClick={() => { setF({ name: u.name, username: u.username, role: u.role }); setErrs({}); setForm(u); }}>Edit</button>;
  const reset = async (u: User) => {
    if (!window.confirm(`Reset the password of ${u.name}? Their current password stops working.`)) return;
    try { setIssued({ username: u.username, password: await resetPassword(u.id), reset: true }); setList(users()); }
    catch (x) { window.alert((x as Error).message); setList(users()); }
  };
  const resetBtn = (u: User) => <button className={btn} aria-label={`Reset password for ${u.name}`} onClick={() => reset(u)}>Reset password</button>;
  const actions = (u: User) => {
    if (u.id === me?.id) return <>{editBtn(u)} <span className="text-xs text-muted">Your account</span></>;
    if (u.status === "pending") return <>{button(u, "approved")} {button(u, "rejected")}</>;
    if (u.status === "deactivated") return <>{editBtn(u)} {button(u, "approved", "Reactivate")} {resetBtn(u)}</>;
    if (u.status === "approved") return <>{editBtn(u)} {isLastAdmin(u, list) ? <span className="text-xs text-muted">Last active administrator; cannot be deactivated</span> : button(u, "deactivated")} {resetBtn(u)}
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
      ) : form ? (
        <form onSubmit={create} noValidate className="card grid gap-4 p-5 sm:grid-cols-2" aria-label={editing ? `Edit ${editing.name}` : "Add account"}>
          <Field label="Full name" error={errs.name}><input autoFocus className={`${inputCls} h-9`} value={f.name} onChange={upd("name")} /></Field>
          <Field label="Username" error={errs.username}><input autoComplete="off" readOnly={!!editing} className={`${inputCls} h-9 read-only:bg-slate-50`} value={f.username} onChange={upd("username")} /></Field>
          {/* Table 33 note: a PAMO staff member may be given the SBPS analyst role when no analyst is available. */}
          <Field label="Role" hint={editing?.id === me?.id ? "You cannot change your own role." : undefined}><select disabled={editing?.id === me?.id} className={`${inputCls} h-9`} value={f.role} onChange={upd("role")}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          {!editing && <p className="self-end text-sm text-muted">The account is approved at once. A temporary password is shown after you create it.</p>}
          <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{editing ? "Save" : "Create account"}</button>
            <button type="button" className={btn} onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      ) : <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={() => { setF(EMPTY); setErrs({}); setForm("add"); }}>Add account</button>}
      <div role={msg && !msg.ok ? "alert" : "status"} className={msg ? `text-sm ${msg.ok ? "text-muted" : "text-red-700"}` : "sr-only"}>{msg?.text}</div>
      <section className="card overflow-x-auto">
        <table aria-label="Accounts" className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr>{["Name", "Username", "Role", "Location note", "Status", "Created", "Actions"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {list.map((u) => (<tr key={u.id} className="hover:bg-slate-50">
              <td className={`${td} font-medium`}>{u.name}</td><td className={td}>{u.username}</td><td className={td}>{ROLE_LABEL[u.role]}{u.role === "volunteer" && u.trained && <span className="text-muted"> · trained</span>}</td>
              <td className={td}>{u.location}</td><td className={td}>{STATUS_LABEL[u.status]}{u.rejectReason && <span className="block text-xs text-muted">Reason: {u.rejectReason}</span>}</td><td className={td}>{u.createdAt}</td><td className={td}>{actions(u)}</td></tr>))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
