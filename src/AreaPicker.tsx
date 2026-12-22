import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { addBasemap } from "./LevelMap";
import { addFocus } from "./focusMap";
import { parsePoints } from "./logic/areas";

type Pt = [number, number];
const fmt = (p: Pt[]) => p.map(([la, ln]) => `${la}, ${ln}`).join("\n");

// Draw an area outline: click the map to add points, or type them (one "lat, lng" per line) for keyboard use and exact values.
export default function AreaPicker({ points, onChange, center }: { points: Pt[]; onChange: (p: Pt[]) => void; center: Pt }) {
  const el = useRef<HTMLDivElement>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const add = useRef(onChange);
  add.current = onChange;
  const pts = useRef(points);
  pts.current = points;
  const [text, setText] = useState(fmt(points));
  const [bad, setBad] = useState("");

  useEffect(() => {
    let dead = false;
    const m = L.map(el.current!, { zoomControl: true, attributionControl: false, minZoom: 6, maxBounds: [[3.5, 115], [22, 128]] });
    // Boundary and place names help the administrator draw inside the seascape; the view stays on the area.
    void addFocus(m, () => dead, addBasemap(m, () => dead), { fit: false });
    m.setView(pts.current[0] ?? center, 12);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => {
      pts.current = [...pts.current, [Math.round(e.latlng.lat * 1e6) / 1e6, Math.round(e.latlng.lng * 1e6) / 1e6]]; // now, so two quick clicks both count
      add.current(pts.current);
    });
    return () => { dead = true; m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- the map is built once; points are drawn by the effect below

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    if (points.length >= 3) L.polygon(points, { color: "#0f6f66", weight: 2, fillOpacity: 0.15 }).addTo(g);
    else if (points.length === 2) L.polyline(points, { color: "#0f6f66", weight: 2 }).addTo(g);
    points.forEach((p) => L.circleMarker(p, { radius: 4, color: "#fff", weight: 1, fillColor: "#0f6f66", fillOpacity: 1 }).addTo(g));
    setText(fmt(points));
  }, [points]);

  const apply = () => {
    const rows = parsePoints(text);
    if (!rows) { setBad("Write one point per line as: latitude, longitude"); return; }
    setBad(""); onChange(rows);
  };
  const btn = "h-8 rounded-md border border-slate-300 px-2.5 text-xs font-medium hover:bg-slate-50 disabled:opacity-50";
  return (
    <div className="space-y-2">
      <div ref={el} className="h-72 w-full cursor-crosshair rounded-md border border-line" aria-label="Map: click to add outline points" role="application" />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted">{points.length} point{points.length === 1 ? "" : "s"}</span>
        <button type="button" className={btn} disabled={!points.length} onClick={() => onChange(points.slice(0, -1))}>Undo last point</button>
        <button type="button" className={btn} disabled={!points.length} onClick={() => onChange([])}>Clear outline</button>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-brand">Type the points instead</summary>
        <label className="mt-2 block text-xs text-muted">One point per line: latitude, longitude
          <textarea className="mt-1 block min-h-24 w-full rounded-md border border-slate-300 p-2 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} /></label>
        {bad && <p role="alert" className="text-xs text-red-700">{bad}</p>}
        <button type="button" className={`${btn} mt-1`} onClick={apply}>Use these points</button>
      </details>
    </div>
  );
}
