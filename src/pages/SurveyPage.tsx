import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { FILMED, PATH_SOURCE, type Survey as SurveyRow } from "../data/seed";
import { LevelBadge, TierBadge } from "../levelStyle";
import { provisionalRange } from "../logic/levels";
import { meanSpeed, speedText } from "../logic/gpx";
import { areas, canReprocess, getSettings, isOwnSurvey, openDraft, reprocessSurvey, reviewSurvey, simulateFailure, simulateProcessing, surveys } from "../store";
import { downloadCsv } from "./ReportPage";
import { DemoButton, Field, inputCls } from "../ui";

const btn = "h-9 rounded-md px-4 text-sm font-semibold";

// Shows what was saved, and lets an analyst approve or reject a survey waiting for review.
// Keyed by id, so moving to another survey starts with fresh state.
// `provisional`: FR-09's provisional level range of an unreviewed tier A survey, from the level method (src/logic/levels.ts).
// Default: the range from the automated count, computed now and never stored (manuscript 3.5.3, rule four).
const unreviewed = (s: SurveyRow) => { const r = provisionalRange(s, getSettings()); return r && <LevelBadge range={r} />; };
export default function SurveyPage({ provisional = unreviewed }: { provisional?: (s: SurveyRow) => ReactNode }) { const { id } = useParams(); return <Survey key={id} id={id} provisional={provisional} />; }

function Survey({ id, provisional }: { id?: string; provisional?: (s: SurveyRow) => ReactNode }) {
  const me = useAuth().user;
  const nav = useNavigate();
  const [s, setS] = useState(() => surveys().find((x) => x.id === id));
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  if (!s) return <p>Survey not found. <Link className="text-brand underline" to="/">Back to Overview</Link></p>;
  const d = s.details, speed = d?.gpx && meanSpeed(d.gpx);
  const pt = (p?: [number, number]) => (p ? p.join(", ") : "Not given");
  const rows: [string, string][] = [
    ["Area", areas().find((a) => a.id === s.areaId)?.name ?? "–"], ["Date", s.date], ["Status", s.status], ["Recorded by", s.reporter],
    ...(s.failure ? [["Error", s.failure.reason]] as [string, string][] : []),
    ...(["Created", "Uploaded", "Processing", "Failed"].includes(s.status) ? [] : [["COTS counted", String(s.cots)],
      // FR-23: tier C has no density or level, only the count per minute of footage.
      ...(s.tier === "C" ? [["COTS per minute of footage", s.minutes > 0 ? (s.cots / s.minutes).toFixed(2) : "Footage length not known"]] : []),
      ...(s.areaM2 ? [["Surveyed area", `${s.areaM2.toLocaleString()} m²`]] : []), ...(s.segments ? [["Tow sections", String(s.segments.length)]] : []),
      ...(s.pathM ? [["Path surveyed", `${s.pathM.toLocaleString()} m`]] : [])] as [string, string][]),
    ...(d ? [["Start time", d.startTime ?? "Not given"], ["How filmed", d.filmedMethod ? FILMED[d.filmedMethod] : "Not given"], ["Depth", d.depthM !== undefined ? `${d.depthM} m` : "Not given"],
      ["Camera model", d.cameraModel ?? "Not given"], ["Videos", `${d.videos.length} file${d.videos.length === 1 ? "" : "s"}`], ["Secchi / visibility", [d.secchiM, d.visibilityM].map((v) => (v === undefined ? "not given" : `${v} m`)).join(" / ")],
      ["Reef depth range", d.depthMin !== undefined && d.depthMax !== undefined ? `${d.depthMin} to ${d.depthMax} m` : "Not given"],
      ["Planned sections", String(d.plannedSections ?? "Not given")], ["Crew", d.crew.join(", ") || "Not given"],
      ["Path length", d.pathLengthM ? `${d.pathLengthM.toLocaleString()} m${d.pathSource ? `, from ${PATH_SOURCE[d.pathSource].toLowerCase()}` : ""}` : "Not known"],
      // 3.5.2: the mean speed along the path, to compare with the 4-knot maximum and the AIMS 4 km/h; it never changes the level.
      ["Mean speed along the path", speed ? speedText(speed) : "Not known"],
      ["Start point", pt(d.startPoint)], ["End point", pt(d.endPoint)], ["Note", d.note ?? "Not given"]] as [string, string][] : []),
    ...(s.review ? [["Reviewed by", `${s.review.by}, ${new Date(s.review.at).toLocaleString()}`], ["Remarks", s.review.remarks || "None"]] as [string, string][] : []),
  ];
  const waiting = s.status === "Pending Review";
  const canEdit = (me?.role === "pamo" || me?.role === "analyst") && (waiting || s.status === "Editing");
  const draft = () => { try { openDraft(s.id); nav(`/surveys/${s.id}/draft`); } catch (e) { setError((e as Error).message); } };
  const own = !!me && isOwnSurvey(s, me);
  const decide = (decision: "Approved" | "Rejected") => {
    try {
      reviewSurvey(s.id, decision, remarks);
      const next = surveys().find((x) => x.id === s.id);
      setS(next);
      setError("");
      setDone(decision === "Rejected" ? `Survey ${s.id} rejected.` : `Survey ${s.id} approved${next?.status === "Official" ? " and Official" : `, unverified (tier ${s.tier})`}. Its report is ready.`);
      requestAnimationFrame(() => head.current?.focus()); // the panel unmounts, so keep keyboard focus on the page
    } catch (e) { setError((e as Error).message); }
  };
  const note = s.status === "Created" ? "Saved as a draft. Upload the video to start processing." : "";
  const queued = s.status === "Uploaded" || s.status === "Processing";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-3"><h1 ref={head} tabIndex={-1} className="text-xl font-semibold">Survey {s.id}</h1><TierBadge tier={s.tier} /></div>
      <p role="status" className="text-sm font-medium text-emerald-700">{done}</p>
      <div className="card divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm"><span className="text-muted">{k}</span><span className="text-right font-medium">{v}</span></div>)}</div>
      {!!d?.flags?.length && <section className="card border-amber-300 p-5" aria-labelledby="flags-h">
        <h2 id="flags-h" className="font-semibold text-amber-900">Flagged for the analyst</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{d.flags.map((x) => <li key={x}>{x}</li>)}</ul></section>}
      {note && <p className="text-sm text-muted">{note}</p>}
      {queued && <Processing id={s.id} tierA={s.tier === "A"} onDone={() => { setS(surveys().find((x) => x.id === s.id)); setDone(`Processing finished. Survey ${s.id} is waiting for review.`); }}
        onFail={() => { setS(surveys().find((x) => x.id === s.id)); setDone(""); }} />}
      {s.status === "Failed" && <Failed id={s.id} canReprocess={canReprocess(s, me ?? undefined)} onDone={() => { setS(surveys().find((x) => x.id === s.id)); setDone(`Survey ${s.id} is queued for processing again.`); }} />}
      {s.tier === "A" && (waiting || s.status === "Editing") && provisional && <section className="card space-y-1 p-5" aria-labelledby="prov-h">
        <h2 id="prov-h" className="flex items-center gap-2 font-semibold">Provisional level <span className="rounded bg-slate-200 px-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">Unreviewed</span></h2>
        <div className="text-sm">{provisional(s)}</div>
        <p className="text-xs text-muted">From the automated count, before review. It is not the site's level until an analyst approves the survey.</p></section>}
      {s.report && <div className="flex flex-wrap gap-2"><Link className="h-9 rounded-md border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-teal-50" to={`/surveys/${s.id}/report`}>View report (PDF)</Link>
          <button className="h-9 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50" onClick={() => downloadCsv(s, me?.role)}>Download CSV</button></div>}
      {canEdit && <div className="flex flex-wrap items-center gap-3"><button className="h-9 rounded-md border border-brand px-4 text-sm font-semibold text-brand hover:bg-teal-50" onClick={draft}>{s.status === "Editing" ? "Continue Draft" : "Open Draft"}</button>
        <span className="text-sm text-muted">Correct the count by adding or removing boxes on sampled frames.</span>
        {error && !(me?.role === "analyst" && waiting && !own) && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}</div>}
      {me?.role === "analyst" && waiting && (own
        ? <p className="card p-5 text-sm text-muted">You uploaded or edited this survey, so another analyst must review it.</p>
        : <section className="card space-y-3 p-5" aria-labelledby="review-h">
            <h2 id="review-h" className="font-semibold">Review</h2>
            <p className="text-sm text-muted">{s.tier === "A" ? "Approving generates the PDF and CSV report and makes the survey Official." : `Approving generates the PDF and CSV report. Tier ${s.tier} stays approved but unverified.`} Rejecting keeps no report. Either way the review frames are deleted.</p>
            <Field label="Remarks" hint="Required to reject. Saved in the audit log." error={error}>
              <textarea className={`${inputCls} min-h-20 py-2`} value={remarks} maxLength={500} aria-invalid={!!error} onChange={(e) => setRemarks(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <button className={`${btn} bg-brand text-white`} onClick={() => decide("Approved")}>Approve survey</button>
              <button className={`${btn} border border-red-600 text-red-700 hover:bg-red-50`} onClick={() => decide("Rejected")}>Reject survey</button>
            </div>
          </section>)}
    </div>
  );
}

// Sections and density are added for tier A only (3.5.2).
const STAGES = ["Reading video and GPX", "Detecting starfish in frames", "Tracking and counting", "Splitting into tow sections"];
// Demo only: walks through the worker's stages, then saves a made-up count (simulateProcessing).
function Processing({ id, tierA, onDone, onFail }: { id: string; tierA: boolean; onDone: () => void; onFail: () => void }) {
  const stages = tierA ? STAGES : STAGES.slice(0, -1);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState("");
  useEffect(() => {
    if (step < 0) return;
    if (step < stages.length) { const t = setTimeout(() => setStep(step + 1), 700); return () => clearTimeout(t); }
    try { simulateProcessing(id); onDone(); } catch (e) { setError((e as Error).message); }
  }, [step, id, onDone, stages.length]);
  const pct = Math.round((Math.max(step, 0) / stages.length) * 100);
  return (
    <section className="card space-y-3 p-5" aria-labelledby="proc-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="proc-h" className="font-semibold">Processing</h2>
        {step < 0 && <div className="flex flex-wrap gap-2"><DemoButton onClick={() => setStep(0)}>Run processing</DemoButton>
          <DemoButton onClick={() => { try { simulateFailure(id); onFail(); } catch (e) { setError((e as Error).message); } }}>Simulate failure</DemoButton></div>}
      </div>
      {step < 0 ? <p className="text-sm text-muted">The survey is queued. In the demo, Run processing stands in for the processing computer.</p>
        : <>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Processing progress">
            <div className="h-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} /></div>
          <ol className="space-y-1 text-sm">{stages.map((label, i) => <li key={label} className={i < step ? "text-emerald-700" : i === step ? "font-medium" : "text-muted"}>{i < step ? "✓ " : i === step ? "… " : ""}{label}</li>)}</ol>
        </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}

// UC-06 4a/4b: a failed job shows its error (in the table above) and a Reprocess control for PAMO, analysts and the volunteer who uploaded it.
function Failed({ id, canReprocess, onDone }: { id: string; canReprocess: boolean; onDone: () => void }) {
  const [error, setError] = useState("");
  return (
    <section className="card space-y-3 border-red-200 p-5" aria-labelledby="fail-h">
      <h2 id="fail-h" className="font-semibold text-red-800">Processing failed</h2>
      <p className="text-sm text-muted">{canReprocess ? "Reprocess queues the job again; it resumes from its last completed stage." : "PAMO, an SBPS analyst or the volunteer who uploaded it can reprocess it."}</p>
      {canReprocess && <button className={`${btn} bg-brand text-white`} onClick={() => { try { reprocessSurvey(id); onDone(); } catch (e) { setError((e as Error).message); } }}>Reprocess</button>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
