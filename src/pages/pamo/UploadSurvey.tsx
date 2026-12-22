import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CircleCheck, FileVideo, MapPinned, Upload, X } from "lucide-react";
import { FILMED, type FilmedMethod, type GpxInfo, type PositionSource, type SourceKind, type Survey, type VideoInfo } from "../../data/seed";
import { useAuth } from "../../auth";
import { DemoButton, Field, inputCls } from "../../ui";
import { TierBadge } from "../../levelStyle";
import { parseGpx } from "../../logic/gpx";
import { expectedTier } from "../../logic/tier";
import { validateUpload, type UploadErrors } from "../../logic/uploadForm";
import { addSurvey, areas, presets, users } from "../../store";

const SOURCES: { v: SourceKind; l: string }[] = [
  { v: "sbps", l: "SBPS crew" }, { v: "trained_volunteer", l: "Trained volunteer" }, { v: "public", l: "Other volunteer or public report" },
];
const TIER_TEXT = {
  A: "Density, infestation level and removal priority rank after an analyst approves it.",
  B: "Count and path length only. No area, density or level, and not ranked.",
  C: "COTS per minute and an early-warning flag only. No density and no level.",
} as const;

const readVideo = (file: File) => new Promise<VideoInfo & { warn?: string }>((resolve) => {
  const base = { name: file.name, sizeMb: Math.round(file.size / 1e5) / 10, durationS: 0, width: 0, height: 0 };
  const v = document.createElement("video"), url = URL.createObjectURL(file);
  const done = (x: Partial<VideoInfo> & { warn?: string }) => { URL.revokeObjectURL(url); resolve({ ...base, ...x }); };
  v.preload = "metadata";
  v.onloadedmetadata = () => done({ durationS: Math.round(v.duration), width: v.videoWidth, height: v.videoHeight });
  // shortcut: some browsers cannot decode GoPro HEVC, so a failed preview is a warning; the processing worker is the real check.
  v.onerror = () => done({ warn: "This browser cannot preview the file. It will be checked when processing starts." });
  setTimeout(() => done({ warn: "Preview timed out. It will be checked when processing starts." }), 8000);
  v.src = url;
});
const mmss = (s: number) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "length unknown");

// Also the volunteer "New report" form: there the account, not the form, says who recorded the video.
export default function UploadSurvey() {
  const { user } = useAuth();
  const nav = useNavigate();
  const today = new Date().toLocaleDateString("en-CA");
  const openAreas = areas().filter((a) => a.status === "open");
  const asked = useSearchParams()[0].get("area");
  const volunteer = user?.role === "volunteer";
  const trained = !!users().find((u) => u.username === user?.username)?.trained; // read now: an administrator may have changed it since sign-in
  const active = presets().filter((p) => p.active);
  const [f, setF] = useState({ areaId: openAreas.find((a) => a.id === asked)?.id ?? "", sourceKind: "sbps" as SourceKind, reporter: "", date: today, startTime: "", filmedMethod: "", secchi: "", visibility: "", depthMin: "", depthMax: "",
    sections: "", crew: user?.name.replace(" (demo)", "") ?? "", presetId: active[0]?.id ?? "", positionSource: "gpx" as PositionSource, pathLength: "" });
  const [videos, setVideos] = useState<(VideoInfo & { warn?: string })[]>([]);
  const [gpx, setGpx] = useState<GpxInfo | null>(null);
  const [gpxErr, setGpxErr] = useState("");
  const [errs, setErrs] = useState<UploadErrors>({});
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const sourceKind: SourceKind = volunteer ? (trained ? "trained_volunteer" : "public") : f.sourceKind;
  const reporter = volunteer ? user!.name : f.reporter;
  const preset = active.find((p) => p.id === f.presetId);
  const pathLengthM = f.positionSource === "gpx" ? gpx?.distanceM : f.positionSource === "length" ? Number(f.pathLength) || undefined : undefined;
  const tier = useMemo(() => expectedTier({ hasGpx: f.positionSource === "gpx" && !!gpx, hasPreset: !!preset && f.positionSource === "gpx" && !!gpx, pathLengthM, source: sourceKind, untrained: volunteer && !trained, filmedMethod: f.filmedMethod }),
    [f.positionSource, gpx, preset, pathLengthM, sourceKind, volunteer, trained, f.filmedMethod]);

  const addVideos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setVideos((v) => [...v, ...files.map((x) => ({ name: x.name, sizeMb: 0, durationS: 0, width: 0, height: 0, warn: "Reading file…" }))]);
    const read = await Promise.all(files.map(readVideo));
    setVideos((v) => [...v.filter((x) => x.warn !== "Reading file…"), ...read]);
  };
  const addGpx = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { setGpx({ name: file.name, ...parseGpx(await file.text()) }); setGpxErr(""); } catch (x) { setGpx(null); setGpxErr((x as Error).message); }
  };

  const save = (analyze: boolean) => (ev: FormEvent) => {
    ev.preventDefault();
    const e = validateUpload({ ...f, sourceKind, reporter, videoCount: videos.length, gpxOk: !!gpx }, today);
    if (!analyze) { delete e.videoCount; delete e.positionSource; }
    setErrs(e);
    if (Object.keys(e).length) return;
    const crew = f.crew.split(",").map((c) => c.trim()).filter(Boolean);
    const opt = (v: string) => (v.trim() ? Number(v) : undefined);
    let row: Survey;
    try { row = addSurvey({
      areaId: f.areaId, date: f.date, tier: tier.tier, status: analyze ? "Uploaded" : "Created", cots: 0, minutes: Math.round(videos.reduce((s, v) => s + v.durationS, 0) / 60),
      source: sourceKind === "sbps" ? "sbps" : sourceKind === "trained_volunteer" ? "volunteer" : "public",
      reporter: sourceKind === "sbps" ? user!.name : reporter.trim(), uploadedBy: user!.username,
      details: { presetId: tier.tier === "A" ? preset?.id : undefined, startTime: f.startTime, filmedMethod: f.filmedMethod as FilmedMethod, secchiM: opt(f.secchi), visibilityM: opt(f.visibility), depthMin: Number(f.depthMin), depthMax: Number(f.depthMax),
        plannedSections: opt(f.sections), crew, sourceKind, positionSource: f.positionSource, pathLengthM: pathLengthM ? Math.round(pathLengthM) : undefined,
        videos: videos.map(({ warn: _w, ...v }) => v), gpx: gpx ?? undefined },
    } as Omit<Survey, "id">); } catch (x) { const m = (x as Error).message; setErrs(/preset/.test(m) ? { presetId: m } : /trained/.test(m) ? { positionSource: m } : { areaId: m }); return; }
    nav(`/surveys/${row.id}`);
  };

  // Demo: a 33-minute towed survey with an 8.2 km track, so the result is tier A when a preset is active.
  const fillDemo = () => {
    setF({ ...f, areaId: f.areaId || openAreas[0]?.id || "", date: today, startTime: "09:00", filmedMethod: "tow", secchi: "8", visibility: "12", depthMin: "3", depthMax: "12", sections: "",
      crew: f.crew || "J. Dela Cruz, M. Santos", presetId: f.presetId || active[0]?.id || "", positionSource: "gpx" });
    setVideos([{ name: "GX010042.MP4", sizeMb: 3870, durationS: 1980, width: 3840, height: 2160 }]);
    setGpx({ name: "tow-2026-demo.gpx", points: 1980, distanceM: 8200, start: `${today}T01:00:00Z`, end: `${today}T01:33:00Z` });
    setGpxErr(""); setErrs({});
  };
  const sectionM = preset ? 100 / preset.swathM : undefined;
  const card = "card p-5 space-y-4";
  return (
    <form onSubmit={save(true)} noValidate className="mx-auto max-w-6xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-xl font-semibold">{volunteer ? "New report" : "Upload survey"}</h1>
          <DemoButton onClick={fillDemo}>Fill demo form</DemoButton></div>
        <p className="mt-0.5 text-sm text-muted">Secchi depth, visibility, sections and crew are optional.</p>
        <ol className="mt-2 flex gap-2 text-sm" aria-label="Steps">
          {["Details and files", "Analyzing", "Result"].map((s, i) => (
            <li key={s} aria-current={i === 0 ? "step" : undefined} className={`flex items-center gap-2 ${i === 0 ? "font-semibold text-brand" : "text-muted"}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${i === 0 ? "border-brand bg-brand text-white" : "border-slate-300"}`}>{i + 1}</span>{s}{i < 2 && <span className="mx-1 text-slate-300">/</span>}
            </li>))}
        </ol>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={card}>
            <h2 className="font-semibold">Survey details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Survey area" error={errs.areaId} hint={openAreas.find((a) => a.id === f.areaId)?.announcement}>
                <select className={inputCls} value={f.areaId} onChange={set("areaId")}><option value="">Choose an area</option>
                  {openAreas.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.municipality}</option>)}</select></Field>
              <Field label="Survey date" error={errs.date}><input type="date" max={today} className={inputCls} value={f.date} onChange={set("date")} /></Field>
              <Field label="Start time" error={errs.startTime} hint="When the recording started."><input type="time" className={inputCls} value={f.startTime} onChange={set("startTime")} /></Field>
              <Field label="How filmed" error={errs.filmedMethod}><select className={inputCls} value={f.filmedMethod} onChange={set("filmedMethod")}><option value="">Choose one</option>
                {Object.entries(FILMED).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              {!volunteer && <Field label="Who recorded the video" error={errs.sourceKind}>
                <select className={inputCls} value={f.sourceKind} onChange={set("sourceKind")}>{SOURCES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</select></Field>}
              {!volunteer && f.sourceKind !== "sbps" && <Field label="Reported by" error={errs.reporter} hint="Name of the volunteer or group."><input className={inputCls} value={f.reporter} onChange={set("reporter")} /></Field>}
              <Field label="Secchi depth (m)" error={errs.secchi}><input inputMode="decimal" className={inputCls} value={f.secchi} onChange={set("secchi")} /></Field>
              <Field label="Horizontal visibility (m)" error={errs.visibility}><input inputMode="decimal" className={inputCls} value={f.visibility} onChange={set("visibility")} /></Field>
              <Field label="Reef depth, shallowest (m)" error={errs.depthMin}><input inputMode="decimal" className={inputCls} value={f.depthMin} onChange={set("depthMin")} /></Field>
              <Field label="Reef depth, deepest (m)" error={errs.depthMax}><input inputMode="decimal" className={inputCls} value={f.depthMax} onChange={set("depthMax")} /></Field>
              <Field label="Planned number of sections" error={errs.sections} hint={sectionM && f.positionSource === "gpx" ? `Each section is 100 m², about ${Math.round(sectionM)} m of track at this preset.` : undefined}>
                <input inputMode="numeric" className={inputCls} value={f.sections} onChange={set("sections")} /></Field>
              <Field label="Survey crew" error={errs.crew} hint="Separate names with commas."><input className={inputCls} value={f.crew} onChange={set("crew")} /></Field>
            </div>
          </section>

          <section className={card}>
            <h2 className="font-semibold">Video and position</h2>
            <div>
              <div className="text-sm font-medium">Video files</div>
              <ul className="mt-2 space-y-2">
                {videos.map((v, i) => (<li key={i} className="flex items-start gap-3 rounded-md border border-line px-3 py-2 text-sm">
                  <FileVideo size={18} className="mt-0.5 text-muted" aria-hidden />
                  <div className="min-w-0 flex-1"><div className="truncate font-medium">{v.name}</div>
                    <div className="text-xs text-muted">{v.sizeMb ? `${v.sizeMb} MB · ` : ""}{v.width ? `${v.width}×${v.height} · ` : ""}{mmss(v.durationS)}</div>
                    {v.warn && <div className="text-xs text-amber-700">{v.warn}</div>}</div>
                  <button type="button" aria-label={`Remove ${v.name}`} onClick={() => setVideos(videos.filter((_, k) => k !== i))} className="rounded p-1 text-muted hover:bg-slate-100" style={{ minHeight: 0 }}><X size={16} /></button>
                </li>))}
              </ul>
              <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50">
                <Upload size={16} aria-hidden /> Choose video files<input type="file" accept="video/*,.mp4,.mov,.mkv" multiple className="sr-only" onChange={addVideos} /></label>
              {errs.videoCount && <p role="alert" className="mt-1 text-xs text-red-700">{errs.videoCount}</p>}
            </div>

            <fieldset>
              <legend className="text-sm font-medium">How far did the camera travel?</legend>
              <div className="mt-1 flex flex-wrap gap-x-6 text-sm">
                {([["gpx", "I have a GPX track"], ["length", "I know the path length"], ["none", "I do not know"]] as const).map(([v, l]) => (
                  <label key={v} className="flex min-h-11 items-center gap-2"><input type="radio" name="ps" checked={f.positionSource === v} onChange={() => setF({ ...f, positionSource: v })} style={{ minHeight: 0 }} /> {l}</label>))}
              </div>
              {errs.positionSource && <p role="alert" className="text-xs text-red-700">{errs.positionSource}</p>}
            </fieldset>

            {f.positionSource === "gpx" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50">
                    <MapPinned size={16} aria-hidden /> Choose GPX track<input type="file" accept=".gpx,application/gpx+xml" className="sr-only" onChange={addGpx} /></label>
                  {gpx && <p className="mt-2 flex items-start gap-1.5 text-sm"><CircleCheck size={16} className="mt-0.5 text-brand" aria-hidden /><span><b>{gpx.name}</b><br /><span className="text-muted">{gpx.points} points · {Math.round(gpx.distanceM).toLocaleString()} m</span></span></p>}
                  {gpxErr && <p role="alert" className="mt-2 text-xs text-red-700">{gpxErr}</p>}
                </div>
                <Field label="Camera height preset" error={errs.presetId} hint={preset ? `Swath ${preset.swathM} m, cable layback ${preset.laybackM} m.` : "No preset: count and path length only, no area."}>
                  <select className={inputCls} value={f.presetId} onChange={set("presetId")}><option value="">No preset</option>{active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              </div>
            )}
            {f.positionSource === "length" && <div className="max-w-xs"><Field label="Path length (m)" error={errs.pathLength} hint="Measured from a marked transect or a map."><input inputMode="decimal" className={inputCls} value={f.pathLength} onChange={set("pathLength")} /></Field></div>}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <section className="card p-5" aria-live="polite">
            <div className="text-xs font-medium uppercase tracking-wide text-muted">Expected result</div>
            <div className="mt-2"><TierBadge tier={tier.tier} /></div>
            <p className="mt-3 text-sm">{TIER_TEXT[tier.tier]}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">{tier.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {tier.raise && <p className="mt-3 border-t border-line pt-3 text-sm"><b>To improve:</b> {tier.raise}</p>}
          </section>
          <div className="flex flex-col gap-2">
            <button className="flex w-full items-center justify-center gap-2 rounded-md bg-brand font-medium text-white hover:bg-brand-dark"><Upload size={18} aria-hidden /> Upload and analyze</button>
            {/* Nothing can add the video to a saved draft yet, so volunteers do not get one. */}
            {!volunteer && <button type="button" onClick={save(false)} className="w-full rounded-md border border-slate-300 bg-white font-medium hover:bg-slate-50">Save as draft</button>}
          </div>
        </aside>
      </div>
    </form>
  );
}
