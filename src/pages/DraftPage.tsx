import { useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { editBox, finishDraft, surveys } from "../store";
import { Field, inputCls } from "../ui";

const btn = "h-9 rounded-md border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;

// Draft mode: step through sampled frames and correct the count only by drawing or removing boxes (manuscript, Draft Editing).
// Keyed by id, so moving to another survey starts with fresh state.
export default function DraftPage() { const { id } = useParams(); return <Draft key={id} id={id} />; }

function Draft({ id }: { id?: string }) {
  const pic = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const [s, setS] = useState(() => surveys().find((x) => x.id === id));
  const [i, setI] = useState(0);
  const [corner, setCorner] = useState<{ x: number; y: number } | null>(null);
  const [remarks, setRemarks] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  if (!s || s.status !== "Editing" || !s.frames) return <p>This survey is not open in Draft. <Link className="text-brand underline" to={`/surveys/${id}`}>Back to the survey</Link></p>;
  const frames = s.frames;
  const f = frames[i];
  const segCount = f.segment !== undefined && s.segments ? s.segments[f.segment] : undefined;

  const run = (op: Parameters<typeof editBox>[2], done: string) => {
    try {
      editBox(s.id, i, op, remarks);
      const next = surveys().find((x) => x.id === s.id);
      setS(next);
      setError(""); setRemarks("");
      setMsg(`${done} ${next?.frames?.[i].boxes.length ?? 0} boxes on this frame, ${next?.cots} COTS in the survey.`);
    } catch (e) { setError((e as Error).message); }
  };
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) };
    if (!corner) { setCorner(p); setMsg("First corner set. Click the opposite corner of the starfish."); return; }
    setCorner(null);
    const box = { x: Math.min(corner.x, p.x), y: Math.min(corner.y, p.y), w: clamp(Math.abs(p.x - corner.x)), h: clamp(Math.abs(p.y - corner.y)) };
    if (box.w < 1 || box.h < 1) { setError("Box too small: click two opposite corners of the starfish."); return; }
    run({ add: box }, "Box added.");
  };
  const go = (n: number) => { setI(n); setCorner(null); setError(""); setMsg(`Frame ${n + 1} of ${frames.length}, ${frames[n].boxes.length} boxes.`); };
  const finish = () => { try { finishDraft(s.id); nav(`/surveys/${s.id}`); } catch (e) { setError((e as Error).message); } };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-xl font-semibold">Draft: survey {s.id}</h1>
        <p className="text-sm font-medium">Survey count: {s.cots} COTS</p>
      </div>
      <p className="text-sm text-muted">Click two opposite corners on the picture to add a missed starfish. Click a box to remove a false one. Every edit is saved and logged.</p>
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <button className={btn} disabled={i === 0} onClick={() => go(i - 1)} aria-label="Previous frame">Previous</button>
          <span>Frame {i + 1} of {frames.length} · {clock(f.t)}{f.segment !== undefined && <> · segment {f.segment + 1}: {segCount} COTS</>}</span>
          <button className={btn} disabled={i === frames.length - 1} onClick={() => go(i + 1)} aria-label="Next frame">Next</button>
        </div>
        <div ref={pic} tabIndex={-1} className="relative aspect-[4/3] cursor-crosshair overflow-hidden rounded-md bg-slate-900" onClick={pick}>
          <img src={`${import.meta.env.BASE_URL}photos/${f.photo}`} alt={`Frame ${i + 1} of ${frames.length}, ${clock(f.t)}`} className="h-full w-full object-cover" draggable={false} />
          {f.boxes.map((b, k) => (
            <button key={`${b.x},${b.y},${b.w},${b.h},${b.by ?? ""}`} type="button" aria-label={`Remove box ${k + 1} (${b.by ? `drawn by ${b.by}` : "model"})`}
              className={`absolute min-h-6 min-w-6 border-2 shadow-[0_0_0_1px_rgba(0,0,0,.7)] ${b.by ? "border-dashed border-cyan-300" : "border-yellow-300"} hover:bg-red-500/30 focus-visible:bg-red-500/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white focus-visible:ring-2 focus-visible:ring-black`}
              style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
              onClick={(e) => { e.stopPropagation(); setCorner(null); run({ remove: k }, "Box removed."); pic.current?.focus(); }} />
          ))}
          {corner && <span aria-hidden className="absolute h-2 w-2 -translate-x-1 -translate-y-1 rounded-full bg-cyan-300" style={{ left: `${corner.x}%`, top: `${corner.y}%` }} />}
        </div>
        <p className="text-xs text-muted"><span className="font-medium text-yellow-700">Yellow, solid</span>: found by the model. <span className="font-medium text-cyan-700">Cyan, dashed</span>: drawn by a person.</p>
        <Field label="Remarks" hint="Optional. Saved with the next edit in the audit log.">
          <input className={`${inputCls} h-9`} value={remarks} maxLength={500} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
        <p role="status" className="text-sm text-emerald-700">{msg}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      <div className="flex gap-2">
        <button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={finish}>Finish editing</button>
        {corner && <button className={btn} onClick={() => { setCorner(null); setMsg(""); }}>Cancel box</button>}
      </div>
    </div>
  );
}
