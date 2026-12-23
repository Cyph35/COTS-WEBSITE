import { useState, type FormEvent } from "react";
import { AIMS_2024, CONFIDENCE, TOW_M2, validateSet, type ThresholdSet } from "../../logic/levels";
import { getSettings, resetSettings, saveSettings } from "../../store";
import { Field, inputCls } from "../../ui";

// Level and rank settings (manuscript Section 3.5.3, Table 31). SBPS analysts only; the engine reads whatever set is saved here.
type Form = { name: string; a: string; b: string; c: string; minSites: string; from: string; to: string };
const toForm = (s: ThresholdSet): Form => ({ name: s.name, a: String(s.limits[0]), b: String(s.limits[1]), c: String(s.limits[2]),
  minSites: String(s.minSites), from: s.period?.from ?? "", to: s.period?.to ?? "" });
const toSet = (f: Form): ThresholdSet => ({ name: f.name, limits: [Number(f.a), Number(f.b), Number(f.c)],
  minSites: Number(f.minSites), period: f.from || f.to ? { from: f.from, to: f.to } : null });

export default function Settings() {
  const [f, setF] = useState(() => toForm(getSettings()));
  const [err, setErr] = useState<ReturnType<typeof validateSet>>({});
  const [saved, setSaved] = useState("");
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setSaved(""); };
  const num = (k: keyof Form, label: string, error?: string, hint?: string) =>
    <Field label={label} error={error} hint={hint}><input type="number" step="any" inputMode="decimal" className={`${inputCls} h-9`} value={f[k]} onChange={set(k)} /></Field>;

  const save = (e: FormEvent) => {
    e.preventDefault();
    const s = toSet(f), v = validateSet(s);
    setErr(v);
    if (Object.keys(v).length) return;
    saveSettings(s);
    setSaved(`Saved. Levels and ranks now use “${s.name.trim()}”.`);
  };
  const reset = () => { resetSettings(); setF(toForm(AIMS_2024)); setErr({}); setSaved("Reset to the system default threshold set."); };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-xl font-semibold">Settings</h1>
        <p className="mt-0.5 text-sm text-muted">Infestation level limits and removal priority rank. Changes apply to every screen at the next page load. Each result shows the name of the set it used.</p></div>
      <form onSubmit={save} noValidate className="card space-y-6 p-5">
        <Field label="Threshold set name" error={err.name}><input className={`${inputCls} h-9`} value={f.name} onChange={set("name")} /></Field>

        <fieldset className="space-y-3"><legend className="font-semibold">Level limits (COTS per tow)</legend>
          <p className="text-sm text-muted">Each band excludes its lower limit and includes its upper one. 0 is always No COTS Observed; above the last limit is Severe Outbreak.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {num("a", "No Outbreak up to")}{num("b", "Potential Outbreak up to")}{num("c", "Established Outbreak up to")}
          </div>
          {err.limits && <p role="alert" className="text-xs text-red-700">{err.limits}</p>}
        </fieldset>

        <fieldset className="space-y-3"><legend className="font-semibold">Ranking</legend>
          <div className="grid gap-4 sm:grid-cols-3">{num("minSites", "Minimum sites for a rank", err.minSites, "At least 5.")}</div>
          <p className="text-sm text-muted">Fixed by the method, not settings: one tow segment is {TOW_M2.toLocaleString()} m², and the level range is the {CONFIDENCE * 100}% interval of the count. No minimum area is set.</p>
        </fieldset>

        <fieldset className="space-y-3"><legend className="font-semibold">Comparison period</legend>
          <p className="text-sm text-muted">Set by SBPS-PAMO. Leave both empty to use every approved survey up to today.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From" error={err.period}><input type="date" className={`${inputCls} h-9`} value={f.from} onChange={set("from")} /></Field>
            <Field label="To"><input type="date" className={`${inputCls} h-9`} value={f.to} onChange={set("to")} /></Field>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white">Save settings</button>
          <button type="button" onClick={reset} className="h-9 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Reset to AIMS (2024) default</button>
          <span role="status" className="text-sm text-muted">{saved}</span>
        </div>
      </form>
    </div>
  );
}
