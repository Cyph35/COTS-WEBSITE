import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { changePassword } from "../store";
import { Field, inputCls } from "../ui";

// Shown instead of every page while the account still has its temporary password.
export default function ChangePassword({ onDone }: { onDone: () => void }) {
  const { user, logout } = useAuth();
  const [f, setF] = useState({ current: "", next: "", confirm: "" });
  const [err, setErr] = useState<Partial<typeof f>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v: Partial<typeof f> = {};
    if (f.next.length < 8) v.next = "Use at least 8 characters.";
    else if (f.next === f.current) v.next = "Choose a password different from the temporary one.";
    if (f.confirm !== f.next) v.confirm = "Passwords do not match.";
    setErr(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try { await changePassword(user!.id, f.current, f.next); onDone(); }
    catch (x) { setErr({ current: /current password/.test(String(x)) ? "The temporary password is wrong." : "Could not save. Try again." }); setBusy(false); }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form onSubmit={submit} noValidate className="card w-full max-w-sm space-y-4 p-6">
        <div><h1 className="text-xl font-semibold">Set your password</h1>
          <p className="mt-1 text-sm text-muted">Welcome, {user?.name}. Replace the temporary password from your administrator before you continue.</p></div>
        <Field label="Temporary password" error={err.current}><input autoFocus type="password" autoComplete="current-password"className={`${inputCls} h-10`} value={f.current} onChange={set("current")} /></Field>
        <Field label="New password" error={err.next} hint="At least 8 characters."><input type="password" autoComplete="new-password" className={`${inputCls} h-10`} value={f.next} onChange={set("next")} /></Field>
        <Field label="Confirm new password" error={err.confirm}><input type="password" autoComplete="new-password" className={`${inputCls} h-10`} value={f.confirm} onChange={set("confirm")} /></Field>
        <button disabled={busy} className="h-10 w-full rounded-md bg-brand text-sm font-semibold text-white disabled:opacity-60">Save password</button>
        <button type="button" onClick={logout} className="w-full text-sm text-muted underline">Sign out</button>
      </form>
    </main>
  );
}
