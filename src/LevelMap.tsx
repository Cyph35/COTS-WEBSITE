import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LEVEL_COLOR, rangeLabel } from "./levelStyle";
import { attentionKeys } from "./logic/levels";
import { getSettings } from "./store";
import type { AreaStat } from "./logic/siteStats";
import { addFocus } from "./focusMap";

// Offline basemap: Philippine municipal boundaries bundled with the app (geoBoundaries, NAMRIA/PSA/OCHA, CC BY 3.0 IGO).
// An office with its own offline tiles can set TILE_URL (for example "/tiles/{z}/{x}/{y}.png") to draw them underneath.
const TILE_URL = "";
type Muni = { n: string; p: number[][][] };
// Area names are typed by administrators, and Leaflet popups and tooltips take HTML.
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Shared offline basemap: municipal land shapes under everything else.
export function addBasemap(map: L.Map, isDead: () => boolean): L.Control.Attribution {
  if (TILE_URL) L.tileLayer(TILE_URL).addTo(map);
  L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
  const attribution = L.control.attribution({ prefix: false, position: "bottomright" }).addAttribution("Boundaries © geoBoundaries · NAMRIA, PSA, OCHA (CC BY 3.0 IGO)").addTo(map);
  map.createPane("base").style.zIndex = "150"; // keeps the land under the survey dots
  const base = L.canvas({ pane: "base" });
  import("./data/municipalities.json").then((m) => {
    if (isDead()) return;
    const polys = (m.default as Muni[]).flatMap((x) => x.p.map((ring) => ring.map(([lng, lat]) => [lat, lng] as L.LatLngTuple)));
    L.polygon(polys, { stroke: false, fillColor: "#f6f5f0", fillOpacity: 1, interactive: false, renderer: base, pane: "base" }).addTo(map);
    L.polyline(polys.map((r) => [...r, r[0]]), { color: "#c9cfc9", weight: 0.8, interactive: false, renderer: base, pane: "base" }).addTo(map);
  });
  return attribution;
}

/** Map colour key: the upper end of the range, so a small sample that could be an outbreak stands out. */
export const mapLevel = (s: AreaStat) => s.range?.high ?? "none_data";

export default function LevelMap({ stats }: { stats: AreaStat[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dead = false;
    const map = L.map(el.current!, { zoomControl: true, attributionControl: false, preferCanvas: true, minZoom: 6, maxBounds: [[3.5, 115], [22, 128]], maxBoundsViscosity: 0.9 });
    const attribution = addBasemap(map, () => dead);
    const pts = stats.map((s) => [s.area.lat, s.area.lng] as L.LatLngTuple);
    // One area (area report) has zero-size bounds, which fitBounds turns into an infinite zoom.
    if (!pts.length) map.setView([6, 125], 8); else if (pts.length === 1) map.setView(pts[0], 11); else map.fitBounds(L.latLngBounds(pts).pad(0.5));

    const marks: L.CircleMarker[] = [];
    const areasLayer = L.layerGroup().addTo(map);
    const big: string[] = attentionKeys(getSettings()); // the Needs attention levels get a larger dot
    const showNames = () => marks.forEach((m) => (map.getZoom() >= 10 ? m.openTooltip() : m.closeTooltip()));
    stats.forEach((s) => {
      const key = mapLevel(s); // the popup names both ends
      if (s.area.polygon && s.area.polygon.length >= 3) L.polygon(s.area.polygon, { color: LEVEL_COLOR[key], weight: 2, fillColor: LEVEL_COLOR[key], fillOpacity: 0.25, interactive: false }).addTo(areasLayer);
      const m = L.circleMarker([s.area.lat, s.area.lng], { radius: big.includes(key) ? 10 : 8, color: "#fff", weight: 2, fillColor: LEVEL_COLOR[key], fillOpacity: 1 }).addTo(areasLayer);
      marks.push(m);
      m.bindTooltip(esc(s.area.name), { direction: "right", offset: [10, 0], className: "map-label" });
      const label = s.range ? rangeLabel(s.range) : "No level yet";
      m.bindPopup(`<b>${esc(s.area.name)}</b><br>${esc(s.area.municipality)} · ${label}${s.density !== undefined ? `<br>${s.density.toFixed(2)} COTS / 100 m²` : ""}`);
    });
    map.on("zoomend", showNames);
    // Overview fits the office's focus area; a single-area map (area report) stays on its site.
    void addFocus(map, () => dead, attribution, { fit: stats.length !== 1, overlays: { "Survey areas": areasLayer } });
    showNames();
    return () => { dead = true; map.remove(); };
  }, [stats]);
  return <div ref={el} className="min-h-80 w-full flex-1 lg:min-h-[32rem]" role="img" aria-label="Map of the focus area and survey areas coloured by the upper end of the estimated level range" />;
}
