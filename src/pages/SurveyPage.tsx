import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth";
import { FILMED } from "../data/seed";
import { TierBadge } from "../levelStyle";
import { areas, generateReports, isOwnSurvey, openDraft, reviewSurvey, surveys } from "../store";
import { downloadCsv } from "./ReportPage";
import { Field, inputCls } from "../ui";

const btn = "h-9 rounded-md px-4 text-sm font-semibold";

// Minimal survey page for now: shows what was saved, and lets an analyst approve or reject a survey waiting for review.
// Keyed by id, so moving to another survey starts with fresh state.
export default function SurveyPage() { const { id } = useParams(); return <Survey key={id} id={id} />; }

function Survey({ id }: { id?: string }) {
  const me = useAuth().user;
  const nav = useNavigate();
  const [s, setS] = useState(() => surveys().find((x) => x.id === id));
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [reportError, setReportError] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  if (!s) return <p>Survey not found. <Link className="text-brand underline" to="/">Back to Overview</Link></p>;
  const d = s.details;
  const rows: [string, string][] = [
    ["Area", areas().find((a) => a.id === s.areaId)?.name ?? "–"], ["Date", s.date], ["Status", s.status], ["Recorded by", s.reporter],
    ...(d ? [["Start time", d.startTime ?? "Not given"], ["How filmed", d.filmedMethod ? FILMED[d.filmedMethod] : "Not given"], ["Videos", `${d.videos.length} file${d.videos.length === 1 ? "" : "s"}`], ["Secchi / visibility", [d.secchiM, d.visibilityM].map((v) => (v === undefined ? "not given" : `${v} m`)).join(" / ")], ["Reef depth", `${d.depthMin} to ${d.depthMax} m`],
      ["Planned sections", String(d.plannedSections ?? "Not given")], ["Crew", d.crew.join(", ") || "Not given"], ["Path length", d.pathLengthM ? `${d.pathLengthM.toLocaleString()} m` : "Not known"]] as [string, string][] : []),
    ...(s.review ? [["Reviewed by", `${s.review.by}, ${new Date(s.review.at).toLocaleString()}`], ["Remarks", s.review.remarks || "None"]] as [string, string][] : []),
  ];
  const waiting = s.status === "Pending Review";
  const canEdit = (me?.role === "pamo" || me?.role === "analyst") && (waiting || s.status === "Editing");
  const report = () => {
    try { generateReports(s.id); } catch (e) { setReportError((e as Error).message); return; }
    const next = surveys().find((x) => x.id === s.id);
    setS(next);
    try { if (next) downloadCsv(next, me?.role); nav(`/surveys/${s.id}/report`); } catch { setReportError("Report saved, but the CSV download failed. Use Download CSV."); }
  };
  const draft = () => { try { openDraft(s.id); nav(`/surveys/${s.id}/draft`); } catch (e) { setError((e as Error).message); } };
  const own = !!me && isOwnSurvey(s, me);
  const decide = (decision: "Approved" | "Rejected") => {
    try {
      reviewSurvey(s.id, decision, remarks);
      setS(surveys().find((x) => x.id === s.id));
      setError("");
      setDone(`Survey ${s.id} ${decision.toLowerCase()}.`);
      requestAnimationFrame(() => head.current?.focus()); // the panel unmounts, so keep keyboard focus on the page
    } catch (e) { setError((e as Error).message); }
  };
  const note = s.status === "Created" ? "Saved as a draft. Upload the video to start processing."
    : s.status === "Uploaded" || s.status === "Processing" ? "The survey is queued. The processing screen is the next one to be built." : "";
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-3"><h1 ref={head} tabIndex={-1} className="text-xl font-semibold">Survey {s.id}</h1><TierBadge tier={s.tier} /></div>
      <p role="status" className="text-sm font-medium text-emerald-700">{done}</p>
      <div className="card divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm"><span className="text-muted">{k}</span><span className="text-right font-medium">{v}</span></div>)}</div>
      {note && <p className="text-sm text-muted">{note}</p>}
      {s.report ? <div className="flex flex-wrap gap-2"><Link className="h-9 rounded-md border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-teal-50" to={`/surveys/${s.id}/report`}>View report (PDF)</Link>
          <button className="h-9 rounded-md border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50" onClick={() => downloadCsv(s, me?.role)}>Download CSV</button></div>
        : me?.role === "analyst" && s.status === "Approved" && <div className="flex flex-wrap items-center gap-3"><button className="h-9 rounded-md bg-brand px-4 text-sm font-semibold text-white" onClick={report}>Generate reports</button>
          <span className="text-sm text-muted">{s.tier === "A" ? "Creates the PDF and CSV and makes the survey Official." : "Creates the PDF and CSV. Tier B and C stay approved but unverified."}</span>
</div>}
      {reportError && <p role="alert" className="text-sm text-red-700">{reportError}</p>}
      {canEdit && <div className="flex flex-wrap items-center gap-3"><button className="h-9 rounded-md border border-brand px-4 text-sm font-semibold text-brand hover:bg-teal-50" onClick={draft}>{s.status === "Editing" ? "Continue Draft" : "Open Draft"}</button>
        <span className="text-sm text-muted">Correct the count by adding or removing boxes on sampled frames.</span></div>}
      {me?.role === "analyst" && waiting && (own
        ? <p className="card p-5 text-sm text-muted">You uploaded or edited this survey, so another analyst must review it.</p>
        : <section className="card space-y-3 p-5" aria-labelledby="review-h">
            <h2 id="review-h" className="font-semibold">Review</h2>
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
