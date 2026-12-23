import { useState, type FormEvent } from "react";
import type { HeightPreset } from "../../data/seed";
import { localToday, recalibrateWarning, validatePreset, type PresetErrors, type PresetForm } from "../../logic/presets";
import { presets, savePreset, loadDemoData } from "../../store";
import { Field, inputCls, DemoButton } from "../../ui";

const NUMS = ["heightM", "swathM", "swathRangeM", "laybackM"] as const;
type Num = (typeof NUMS)[number];
type Draft = Omit<PresetForm, Num> & Record<Num, string>;
const EMPTY: Draft = { name: "", heightM: "", swathM: "", swathRangeM: "", laybackM: "", calibratedOn: "", active: true };
const fromPreset = ({ id: _id, ...p }: HeightPreset): Draft => ({ ...p, heightM: String(p.heightM), swathM: String(p.swathM), swathRangeM: String(p.swathRangeM), laybackM: String(p.laybackM) });
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
const section = (swathM: number) => `${Math.round(1000 / swathM) / 10} m`;

// Admin page (UC-17): camera height presets. A tier A upload needs an active one.
export default function Presets() {
  const [list, setList] = useState(presets);
  const [edit, setEdit] = useState<{ id?: string; f: Draft } | null>(null);
  const [errs, setErrs] = useState<PresetErrors>({});
  const [msg, setMsg] = useState("");
  const open = (f: Draft, id?: string) => { setEdit({ id, f }); setErrs({}); setMsg(""); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const f: PresetForm = { ...edit.f, heightM: num(edit.f.heightM), swathM: num(edit.f.swathM), swathRangeM: num(edit.f.swathRangeM), laybackM: num(edit.f.laybackM) };
    const v = validatePreset(f, list, localToday(), edit.id);
    setErrs(v);
    if (Object.keys(v).length) return;
    try { const p = savePreset(f, edit.id); setList(presets()); setEdit(null); setMsg([`${p.name} saved.`, recalibrateWarning(p)].filter(Boolean).join(" ")); }
    catch (x) { setErrs({ name: (x as Error).message }); }
  };
  const set = (k: Exclude<keyof Draft, "active">) => (e: { target: { value: string } }) => edit && setEdit({ ...edit, f: { ...edit.f, [k]: e.target.value } });
  const input = (k: Num) => <input type="number" min={0} step="any" className={`${inputCls} h-9`} value={edit!.f[k]} onChange={set(k)} />;
  const swath = num(edit?.f.swathM ?? "");
  const warn = edit && recalibrateWarning({ swathM: swath, swathRangeM: num(edit.f.swathRangeM) });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div><h1 className="text-xl font-semibold">Height presets</h1>
        <p className="mt-0.5 text-sm text-muted">Camera heights calibrated with a tape measure on the seabed. Changes apply to new uploads only; earlier surveys keep the values they were uploaded with.</p></div>
      <p role="status" className="text-sm text-emerald-700">{msg}</p>
      {!list.length && !edit && <DemoButton onClick={() => { loadDemoData(); location.reload(); }}>Add demo presets</DemoButton>}
      {edit ? (
        <form onSubmit={submit} noValidate className="card grid gap-4 p-5 md:grid-cols-2" aria-labelledby="preset-form-h">
          <h2 id="preset-form-h" className="font-semibold md:col-span-2">{edit.id ? `Edit ${list.find((p) => p.id === edit.id)?.name}` : "New height preset"}</h2>
          <Field label="Name" error={errs.name}><input className={`${inputCls} h-9`} value={edit.f.name} maxLength={60} onChange={set("name")} /></Field>
          <Field label="Camera height above the reef (m)" error={errs.heightM}>{input("heightM")}</Field>
          <Field label="Swath width (m)" error={errs.swathM} hint={swath > 0 ? `A 100 m² section is about ${section(swath)} of track.` : "Width of seabed in the frame, read from the tape measure."}>{input("swathM")}</Field>
          <Field label="Range of repeated measurements (m)" error={errs.swathRangeM} hint={warn || "Largest minus smallest swath width measured."}>{input("swathRangeM")}</Field>
          <Field label="Cable layback (m)" error={errs.laybackM} hint="Distance the camera trails behind the boat's GPS receiver at this height.">{input("laybackM")}</Field>
          <Field label="Calibrated on" error={errs.calibratedOn}><input type="date" max={localToday()} className={`${inputCls} h-9`} value={edit.f.calibratedOn} onChange={set("calibratedOn")} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm md:col-span-2">
            <input type="checkbox" checked={edit.f.active} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, active: e.target.checked } })} style={{ minHeight: 0 }} /> Active (offered on Upload)</label>
          <div className="flex gap-2 md:col-span-2">
            <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white">Save preset</button>
            <button type="button" className="h-9 rounded-md border border-slate-300 px-4 text-sm" onClick={() => { setEdit(null); setErrs({}); }}>Cancel</button>
          </div>
        </form>
      ) : <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={() => open(EMPTY)}>Add preset</button>}
      <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Height presets">
        <table className="w-full text-sm">
          <caption className="sr-only">Height presets</caption>
          <thead><tr className="text-left text-xs text-muted">{["Name", "Height", "Swath width", "Range", "Section length", "Layback", "Calibrated on", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>)}
            <th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {!list.length && <tr><td colSpan={9} className="px-4 py-3 text-muted">No height presets yet. Without one, no upload can be tier A.</td></tr>}
            {list.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2 font-medium">{p.name}</td><td className="px-4 py-2">{p.heightM} m</td><td className="px-4 py-2">{p.swathM} m</td><td className="px-4 py-2">{p.swathRangeM} m{recalibrateWarning(p) && <span className="block text-xs text-amber-800">Over 5% of the swath: recalibrate</span>}</td>
                <td className="px-4 py-2">{section(p.swathM)}</td><td className="px-4 py-2">{p.laybackM} m</td><td className="px-4 py-2">{p.calibratedOn}</td><td className="px-4 py-2">{p.active ? "Active" : "Inactive"}</td>
                <td className="px-4 py-2 text-right"><button className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!!edit} aria-label={`Edit ${p.name}`} onClick={() => open(fromPreset(p), p.id)}>Edit</button></td>
              </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
