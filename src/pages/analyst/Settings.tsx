import { useState, type FormEvent } from "react";
import { bandsText, CONFIDENCE, DEFAULT_SET, limitsOf, SETS, UNITS, validateSet, withLimits, type ThresholdSet } from "../../logic/levels";
import { getSettings, resetSettings, saveSettings } from "../../store";
import { Field, inputCls } from "../../ui";

// Level and rank settings (manuscript Section 3.5.3, Table 31). SBPS analysts only; the engine reads whatever set is saved here.
// The analyst picks the published set (Dumas et al. 2020 or AIMS 2024), then may change its limits under a new name.
type Form = { id: ThresholdSet["id"]; name: string; limits: string[]; minSites: string; from: string; to: string };
const toForm = (s: ThresholdSet): Form => ({ id: s.id, name: s.name, limits: limitsOf(s).map(String),
  minSites: String(s.minSites), from: s.period?.from ?? "", to: s.period?.to ?? "" });
const toSet = (f: Form): ThresholdSet => withLimits({ ...SETS[f.id], name: f.name, minSites: Number(f.minSites),
  period: f.from || f.to ? { from: f.from, to: f.to } : null }, f.limits.map(Number));

export default function Settings() {
  const [f, setF] = useState(() => toForm(getSettings()));
  const [err, setErr] = useState<ReturnType<typeof validateSet>>({});
  const [saved, setSaved] = useState("");
  const set = (k: "name" | "minSites" | "from" | "to") => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setSaved(""); };
  const setLimit = (i: number) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, limits: f.limits.map((x, j) => (j === i ? e.target.value : x)) }); setSaved(""); };
  // Choosing another published set starts from its own name and limits; minimum sites and period carry over.
  const choose = (e: React.ChangeEvent<HTMLSelectElement>) => { const b = SETS[e.target.value as Form["id"]]; setF({ ...f, id: b.id, name: b.name, limits: limitsOf(b).map(String) }); setErr({}); setSaved(""); };
  const input = (label: string, value: string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void, error?: string, hint?: string) =>
    <Field key={label} label={label} error={error} hint={hint}><input type="number" step="any" inputMode="decimal" className={`${inputCls} h-9`} value={value} onChange={onChange} /></Field>;
  const base = SETS[f.id], unit = UNITS[base.unit];

  const save = (e: FormEvent) => {
    e.preventDefault();
    const s = toSet(f), v = validateSet(s);
    setErr(v);
    if (Object.keys(v).length) return;
    saveSettings(s);
    setSaved(`Saved. Levels and ranks now use “${s.name.trim()}”.`);
  };
  const reset = () => { resetSettings(); setF(toForm(DEFAULT_SET)); setErr({}); setSaved("Reset to the system default threshold set."); };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-xl font-semibold">Settings</h1>
        <p className="mt-0.5 text-sm text-muted">Infestation level limits and removal priority rank. Changes apply to every screen at the next page load. Each result shows the name of the set it used.</p></div>
      <form onSubmit={save} noValidate className="card space-y-6 p-5">
        <Field label="Published threshold set" hint={base.source}><select className={`${inputCls} h-9`} value={f.id} onChange={choose}>
          {Object.values(SETS).map((b) => <option key={b.id} value={b.id}>{b.name}, {UNITS[b.unit].text}{b.id === DEFAULT_SET.id ? " (default)" : ""}</option>)}</select></Field>
        <Field label="Threshold set name" error={err.name}><input className={`${inputCls} h-9`} value={f.name} onChange={set("name")} /></Field>

        <fieldset className="space-y-3"><legend className="font-semibold">Level limits ({unit.text})</legend>
          <p className="text-sm text-muted">0 is always No COTS Observed. As published: {bandsText(base).join("; ")}.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {base.levels.slice(1, -1).map((l, i) => input(`${l.label} ${l.below ? "below" : "up to"}`, f.limits[i], setLimit(i)))}
          </div>
          {err.limits && <p role="alert" className="text-xs text-red-700">{err.limits}</p>}
        </fieldset>

        <fieldset className="space-y-3"><legend className="font-semibold">Ranking</legend>
          <div className="grid gap-4 sm:grid-cols-3">{input("Minimum sites for a rank", f.minSites, set("minSites"), err.minSites, "At least 5.")}</div>
          <p className="text-sm text-muted">Fixed by the method, not settings: the level range is the {CONFIDENCE * 100}% interval of the count, as {unit.text} (count × {unit.m2.toLocaleString()} m² ÷ surveyed area{base.unit === "tow" ? "; one tow segment is 2,000 m²" : ""}). No minimum area is set.</p>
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
          <button type="button" onClick={reset} className="h-9 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">Reset to {DEFAULT_SET.name} default</button>
          <span role="status" className="text-sm text-muted">{saved}</span>
        </div>
      </form>
    </div>
  );
}
