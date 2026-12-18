import { useState } from "react";
import { auditLog } from "../../store";
import { Field, inputCls } from "../../ui";

const th = "px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted";
const td = "px-4 py-3";
const fmt = (iso: string) => new Date(iso).toLocaleString("en-PH", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Read-only view of the audit log.
export default function AuditLog() {
  const all = auditLog();
  const [action, setAction] = useState("");
  const rows = action ? all.filter((e) => e.action === action) : all;
  const actions = [...new Set(all.map((e) => e.action))].sort();

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div><h1 className="text-xl font-semibold">Audit log</h1>
        <p className="mt-0.5 text-sm text-muted">Who changed what, and when. This page never edits or deletes entries (resetting the demo clears them). <span aria-live="polite">{rows.length} of {all.length} entries.</span></p></div>
      <Field label="Action"><select className={`${inputCls} h-9 w-64`} value={action} onChange={(e) => setAction(e.target.value)}>
        <option value="">All actions</option>{actions.map((a) => <option key={a}>{a}</option>)}</select></Field>
      <section tabIndex={0} aria-label="Audit log table, scrolls sideways" className="card overflow-x-auto">
        <table aria-label="Audit log" className="w-full text-left text-sm">
          <thead className="border-b border-line bg-slate-50"><tr>{["Time", "User", "Action", "Target", "Details"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && <tr><td colSpan={5} className={`${td} text-muted`}>No entries yet.</td></tr>}
            {rows.map((e, i) => (<tr key={`${e.at}-${i}`} className="hover:bg-slate-50">
              <td className={`${td} whitespace-nowrap`}><time dateTime={e.at}>{fmt(e.at)}</time></td><td className={td}>{e.user}</td>
              <td className={`${td} font-medium`}>{e.action}</td><td className={td}>{e.target}</td><td className={`${td} text-muted`}>{e.details ?? "–"}</td></tr>))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
