import { Link, useParams } from "react-router-dom";
import { AREAS } from "../data/seed";
import { TierBadge } from "../levelStyle";
import { surveys } from "../store";

// Minimal survey page for now: shows what was saved. Processing, result and Draft review are built on top of this route.
export default function SurveyPage() {
  const { id } = useParams();
  const s = surveys().find((x) => x.id === id);
  if (!s) return <p>Survey not found. <Link className="text-brand underline" to="/">Back to Overview</Link></p>;
  const d = s.details;
  const rows: [string, string][] = [
    ["Area", AREAS.find((a) => a.id === s.areaId)?.name ?? "–"], ["Date", s.date], ["Status", s.status], ["Recorded by", s.reporter],
    ...(d ? [["Videos", `${d.videos.length} file${d.videos.length === 1 ? "" : "s"}`], ["Secchi / visibility", `${d.secchiM} m / ${d.visibilityM} m`], ["Reef depth", `${d.depthMin} to ${d.depthMax} m`],
      ["Planned sections", String(d.plannedSections)], ["Crew", d.crew.join(", ")], ["Path length", d.pathLengthM ? `${d.pathLengthM.toLocaleString()} m` : "Not known"]] as [string, string][] : []),
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-3"><h1 className="text-xl font-semibold">Survey {s.id}</h1><TierBadge tier={s.tier} /></div>
      <div className="card divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm"><span className="text-muted">{k}</span><span className="text-right font-medium">{v}</span></div>)}</div>
      <p className="text-sm text-muted">{s.status === "Created" ? "Saved as a draft. Upload the video to start processing." : "The survey is queued. The processing screen is the next one to be built."}</p>
    </div>
  );
}
