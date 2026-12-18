import { useState } from "react";
import { useAuth } from "../../auth";
import type { AccountStatus, User } from "../../data/seed";
import { ROLE_LABEL } from "../../nav";
import { isLastAdmin, setStatus, users } from "../../store";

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
  const button = (u: User, s: AccountStatus, label = VERB[s]!) => <button className={btn} aria-label={`${label} ${u.name}`} onClick={() => act(u, s)}>{label}</button>;
  const actions = (u: User) => {
    if (u.id === me?.id) return <span className="text-xs text-muted">Your account</span>;
    if (u.status === "pending") return <>{button(u, "approved")} {button(u, "rejected")}</>;
    if (u.status === "deactivated") return button(u, "approved", "Reactivate");
    if (u.status === "approved") return isLastAdmin(u, list) ? <span className="text-xs text-muted">Last active administrator; cannot be deactivated</span> : button(u, "deactivated");
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Accounts</h1>
        <p className="mt-0.5 text-sm text-muted">Accounts are never deleted. Deactivated accounts cannot sign in and can be reactivated.</p></div>
      <div role={msg && !msg.ok ? "alert" : "status"} className={msg ? `text-sm ${msg.ok ? "text-muted" : "text-red-700"}` : "sr-only"}>{msg?.text}</div>
      <section className="card overflow-x-auto">
        <table aria-label="Accounts" className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr>{["Name", "Username", "Role", "Organisation", "Status", "Created", "Actions"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {list.map((u) => (<tr key={u.id} className="hover:bg-slate-50">
              <td className={`${td} font-medium`}>{u.name}</td><td className={td}>{u.username}</td><td className={td}>{ROLE_LABEL[u.role]}</td>
              <td className={td}>{u.org}</td><td className={td}>{STATUS_LABEL[u.status]}</td><td className={td}>{u.createdAt}</td><td className={td}>{actions(u)}</td></tr>))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
