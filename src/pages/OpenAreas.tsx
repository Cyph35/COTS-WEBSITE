import { Link } from "react-router-dom";
import { areas } from "../store";

// Volunteer start page (UC-21): only Open areas, with what SBPS announced. No levels or counts: volunteers see only their own surveys (Table 33).
export default function OpenAreas() {
  const open = areas().filter((a) => a.status === "open");
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div><h1 className="text-xl font-semibold">Open areas</h1>
        <p className="mt-0.5 text-sm text-muted">Areas where SBPS wants survey videos now. Choose one to send a report.</p></div>
      {!open.length && <p className="card p-5 text-sm text-muted">No area is open right now. Check again later.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">{open.map((a) => (
        <li key={a.id} className="card flex flex-col gap-3 p-5">
          <div><h2 className="font-semibold">{a.name}</h2><p className="text-sm text-muted">{a.municipality} · near {a.lat.toFixed(4)}, {a.lng.toFixed(4)}</p></div>
          {a.announcement && <p className="whitespace-pre-line text-sm">{a.announcement}</p>}
          <p className="text-sm text-muted">Depth {a.depthMin} to {a.depthMax} m{a.note && ` · ${a.note}`}{a.opens && ` · From ${a.opens}`}{a.closes && ` · Until ${a.closes}`}</p>
          <Link className="mt-auto inline-flex min-h-11 w-fit items-center rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark" to={`/new?area=${a.id}`} aria-label={`New report here: ${a.name}`}>New report here</Link>
        </li>))}</ul>
    </div>
  );
}
