import { useState, type FormEvent } from "react";
import AreaPicker from "../../AreaPicker";
import type { Area } from "../../data/seed";
import { validateArea, type AreaErrors, type AreaForm } from "../../logic/areas";
import { areas, saveArea, loadDemoData } from "../../store";
import { Field, inputCls, DemoButton } from "../../ui";

const STATUS: Record<Area["status"], string> = { unpublished: "Unpublished", open: "Open", closed: "Closed" };
const btn = "rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50";
type Draft = Omit<AreaForm, "depthMin" | "depthMax"> & { depthMin: string; depthMax: string };
const EMPTY: Draft = { name: "", municipality: "", depthMin: "", depthMax: "", note: "", status: "unpublished", polygon: [], announcement: "", opens: "", closes: "" };
const fromArea = (a: Area): Draft => ({ name: a.name, municipality: a.municipality, depthMin: String(a.depthMin), depthMax: String(a.depthMax), note: a.note,
  status: a.status, polygon: a.polygon ?? [], announcement: a.announcement ?? "", opens: a.opens ?? "", closes: a.closes ?? "" });

// Admin page (UC-20): survey areas that SBPS opens for contributions. Only Open areas are offered on Upload (UC-21).
export default function Areas() {
  const [list, setList] = useState(areas);
  const [edit, setEdit] = useState<{ id?: string; f: Draft } | null>(null);
  const [errs, setErrs] = useState<AreaErrors>({});
  const [msg, setMsg] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const f: AreaForm = { ...edit.f, depthMin: edit.f.depthMin === "" ? NaN : Number(edit.f.depthMin), depthMax: edit.f.depthMax === "" ? NaN : Number(edit.f.depthMax) };
    const v = validateArea(f, list, edit.id);
    setErrs(v);
    if (Object.keys(v).length) return;
    try { const a = saveArea(f, edit.id); setList(areas()); setEdit(null); setMsg(`${a.name} saved.`); }
    catch (x) { setErrs({ name: (x as Error).message }); }
  };
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => edit && setEdit({ ...edit, f: { ...edit.f, [k]: e.target.value } });
  const center = (list[0] ? [list[0].lat, list[0].lng] : [5.95, 125.2]) as [number, number];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div><h1 className="text-xl font-semibold">Sites and areas</h1>
        <p className="mt-0.5 text-sm text-muted">Survey areas that SBPS opens for contributions. Contributors see only Open areas when they upload.</p></div>
      <p role="status" className="text-sm text-emerald-700">{msg}</p>
      {!list.length && !edit && <DemoButton onClick={() => { loadDemoData(); location.reload(); }}>Add demo areas</DemoButton>}
      {edit ? (
        <form onSubmit={submit} noValidate className="card grid gap-4 p-5 md:grid-cols-2" aria-labelledby="area-form-h">
          <h2 id="area-form-h" className="font-semibold md:col-span-2">{edit.id ? `Edit ${list.find((a) => a.id === edit.id)?.name}` : "New survey area"}</h2>
          <div className="space-y-3">
            <Field label="Name" error={errs.name}><input className={`${inputCls} h-9`} value={edit.f.name} maxLength={60} onChange={set("name")} /></Field>
            <Field label="Site or municipality" error={errs.municipality}><input className={`${inputCls} h-9`} value={edit.f.municipality} maxLength={60} onChange={set("municipality")} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Shallowest (m)" error={errs.depth}><input type="number" min={0} max={60} className={`${inputCls} h-9`} value={edit.f.depthMin} onChange={set("depthMin")} /></Field>
              <Field label="Deepest (m)"><input type="number" min={0} max={60} className={`${inputCls} h-9`} value={edit.f.depthMax} onChange={set("depthMax")} /></Field>
            </div>
            <Field label="Reef note" hint="Optional, for example the reef type."><input className={`${inputCls} h-9`} value={edit.f.note} maxLength={300} onChange={set("note")} /></Field>
            <Field label="Status" error={errs.status}><select className={`${inputCls} h-9`} value={edit.f.status} onChange={set("status")}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Announcement" hint="Optional. Shown to contributors while the area is Open."><textarea className={`${inputCls} min-h-16 py-2`} value={edit.f.announcement} maxLength={500} onChange={set("announcement")} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Opens"><input type="date" className={`${inputCls} h-9`} value={edit.f.opens} onChange={set("opens")} /></Field>
              <Field label="Closes" error={errs.closes}><input type="date" className={`${inputCls} h-9`} value={edit.f.closes} onChange={set("closes")} /></Field>
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium">Outline</p>
            <AreaPicker key={edit.id ?? "new"} points={edit.f.polygon} center={edit.f.polygon[0] ?? center} onChange={(polygon) => setEdit({ ...edit, f: { ...edit.f, polygon } })} />
            {errs.polygon && <p role="alert" className="text-xs text-red-700">{errs.polygon}</p>}
          </div>
          <div className="flex gap-2 md:col-span-2">
            <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white">Save area</button>
            <button type="button" className="h-9 rounded-md border border-slate-300 px-4 text-sm" onClick={() => { setEdit(null); setErrs({}); }}>Cancel</button>
          </div>
        </form>
      ) : <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={() => { setEdit({ f: EMPTY }); setErrs({}); setMsg(""); }}>Add area</button>}
      <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Survey areas">
        <table className="w-full text-sm">
          <caption className="sr-only">Survey areas</caption>
          <thead><tr className="text-left text-xs text-muted">{["Name", "Site", "Status", "Depth", "Open dates", "Outline", ""].map((h) => <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{list.map((a) => (
            <tr key={a.id}>
              <td className="px-4 py-2 font-medium">{a.name}</td><td className="px-4 py-2">{a.municipality}</td><td className="px-4 py-2">{STATUS[a.status]}</td>
              <td className="px-4 py-2">{a.depthMin} to {a.depthMax} m</td><td className="px-4 py-2">{a.opens || a.closes ? `${a.opens || "…"} to ${a.closes || "…"}` : "–"}</td>
              <td className="px-4 py-2">{a.polygon?.length ? `${a.polygon.length} points` : "Not drawn"}</td>
              <td className="px-4 py-2 text-right"><button className={btn} aria-label={`Edit ${a.name}`} onClick={() => { setEdit({ id: a.id, f: fromArea(a) }); setErrs({}); setMsg(""); }}>Edit</button></td>
            </tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
