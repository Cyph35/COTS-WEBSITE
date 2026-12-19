import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LEVELS, LEVEL_COLOR } from "./levelStyle";
import type { AreaStat } from "./logic/siteStats";

// Offline basemap: Philippine municipal boundaries bundled with the app (geoBoundaries, NAMRIA/PSA/OCHA, CC BY 3.0 IGO).
// An office with its own offline tiles can set TILE_URL (for example "/tiles/{z}/{x}/{y}.png") to draw them underneath.
const TILE_URL = "";
type Muni = { n: string; p: number[][][] };
// Area names are typed by administrators, and Leaflet popups and tooltips take HTML.
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Shared offline basemap: municipal land shapes under everything else.
export function addBasemap(map: L.Map, isDead: () => boolean) {
  if (TILE_URL) L.tileLayer(TILE_URL).addTo(map);
  L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
  L.control.attribution({ prefix: false, position: "bottomright" }).addAttribution("Boundaries © geoBoundaries · NAMRIA, PSA, OCHA (CC BY 3.0 IGO)").addTo(map);
  map.createPane("base").style.zIndex = "150"; // keeps the land under the survey dots
  const base = L.canvas({ pane: "base" });
  import("./data/municipalities.json").then((m) => {
    if (isDead()) return;
    const polys = (m.default as Muni[]).flatMap((x) => x.p.map((ring) => ring.map(([lng, lat]) => [lat, lng] as L.LatLngTuple)));
    L.polygon(polys, { stroke: false, fillColor: "#f6f5f0", fillOpacity: 1, interactive: false, renderer: base, pane: "base" }).addTo(map);
    L.polyline(polys.map((r) => [...r, r[0]]), { color: "#c9cfc9", weight: 0.8, interactive: false, renderer: base, pane: "base" }).addTo(map);
  });
}

export default function LevelMap({ stats }: { stats: AreaStat[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dead = false;
    const map = L.map(el.current!, { zoomControl: true, attributionControl: false, preferCanvas: true, minZoom: 6, maxBounds: [[3.5, 115], [22, 128]], maxBoundsViscosity: 0.9 });
    addBasemap(map, () => dead);
    const pts = stats.map((s) => [s.area.lat, s.area.lng] as L.LatLngTuple);
    // One area (area report) has zero-size bounds, which fitBounds turns into an infinite zoom.
    if (!pts.length) map.setView([6, 125], 8); else if (pts.length === 1) map.setView(pts[0], 11); else map.fitBounds(L.latLngBounds(pts).pad(0.5));

    const marks: L.CircleMarker[] = [];
    const showNames = () => marks.forEach((m) => (map.getZoom() >= 10 ? m.openTooltip() : m.closeTooltip()));
    stats.forEach((s) => {
      const key = s.level ?? "none_data";
      const m = L.circleMarker([s.area.lat, s.area.lng], { radius: s.level === "severe" || s.level === "established" ? 10 : 8, color: "#fff", weight: 2, fillColor: LEVEL_COLOR[key], fillOpacity: 1 }).addTo(map);
      marks.push(m);
      m.bindTooltip(esc(s.area.name), { direction: "right", offset: [10, 0], className: "map-label" });
      const label = s.level ? LEVELS[s.level].label : "No official level yet";
      m.bindPopup(`<b>${esc(s.area.name)}</b><br>${esc(s.area.municipality)} · ${label}${s.density !== undefined ? `<br>${s.density.toFixed(2)} COTS / 100 m²` : ""}`);
    });
    map.on("zoomend", showNames);
    showNames();
    return () => { dead = true; map.remove(); };
  }, [stats]);
  return <div ref={el} className="h-80 w-full flex-1 lg:min-h-[26rem]" role="img" aria-label="Map of survey areas coloured by outbreak level" />;
}
