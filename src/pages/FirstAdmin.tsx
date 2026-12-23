import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { validateAccount, type AccountForm, type FormErrors } from "../logic/register";
import { createFirstAdmin, usernameTaken } from "../store";
import { DemoButton, Field, inputCls } from "../ui";

const EMPTY: AccountForm = { name: "", username: "", password: "", confirm: "" };

// Shown instead of every page while the system has no administrator (first run, or after "Start fresh").
export default function FirstAdmin() {
  const { login } = useAuth();
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof AccountForm) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const input = (k: keyof AccountForm, type = "text", auto?: string) =>
    <input type={type} autoComplete={auto} autoFocus={k === "name"} className={`${inputCls} h-10`} value={f[k]} onChange={set(k)} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateAccount(f, usernameTaken);
    setErr(v);
    if (Object.keys(v).length || busy) return;
    setBusy(true);
    try { await createFirstAdmin(f); await login(f.username, f.password); }
    catch { setErr({ username: "Could not create the administrator. Reload the page and try again." }); setBusy(false); }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form onSubmit={submit} noValidate className="card grid w-full max-w-lg gap-4 p-6 sm:grid-cols-2">
        <div className="sm:col-span-2"><h1 className="text-xl font-semibold">Create the first administrator</h1>
          <p className="mt-1 text-sm text-muted">This system has no accounts yet. The administrator you create here adds the other accounts.</p></div>
        <Field label="Full name" error={err.name}>{input("name", "text", "name")}</Field>
        <Field label="Username" error={err.username}>{input("username", "text", "username")}</Field>
        <Field label="Password" error={err.password} hint="At least 8 characters.">{input("password", "password", "new-password")}</Field>
        <Field label="Confirm password" error={err.confirm}>{input("confirm", "password", "new-password")}</Field>
        <DemoButton className="sm:col-span-2" onClick={() => setF({ name: "Admin (demo)", username: "admin1", password: "admin-pass", confirm: "admin-pass" })}>Fill demo administrator</DemoButton>
        <button disabled={busy} className="h-10 rounded-md bg-brand text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">Create administrator</button>
      </form>
    </main>
  );
}
