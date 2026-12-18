import { useState } from "react";
import type { AccountStatus, User } from "../../data/seed";
import { ROLE_LABEL } from "../../nav";
import { isLastAdmin, setStatus, users } from "../../store";

const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";
const btn = "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50";
const STATUS_LABEL: Record<AccountStatus, string> = { pending: "Pending approval", approved: "Active", rejected: "Not approved", deactivated: "Deactivated" };

export default function Accounts() {
  const [list, setList] = useState(users);
  const act = (u: User, s: AccountStatus) => { setStatus(u.id, s); setList(users()); };
  const actions = (u: User) => {
    if (u.status === "pending") return <><button className={btn} onClick={() => act(u, "approved")}>Approve</button> <button className={btn} onClick={() => act(u, "rejected")}>Reject</button></>;
    if (u.status === "deactivated") return <button className={btn} onClick={() => act(u, "approved")}>Reactivate</button>;
    if (u.status === "approved") return isLastAdmin(u, list)
      ? <span className="text-xs text-muted">Last active administrator; cannot be deactivated</span>
      : <button className={btn} onClick={() => act(u, "deactivated")}>Deactivate</button>;
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Accounts</h1>
        <p className="mt-0.5 text-sm text-muted">Accounts are never deleted. Deactivated accounts cannot sign in and can be reactivated.</p></div>
      <section className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr><th className={th}>Name</th><th className={th}>Username</th><th className={th}>Role</th>
            <th className={th}>Organisation</th><th className={th}>Status</th><th className={th}>Created</th><th className={th}>Actions</th></tr></thead>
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
