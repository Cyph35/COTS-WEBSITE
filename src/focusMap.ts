import L from "leaflet";

// The office's focus area comes from public/focus/<VITE_FOCUS>/focus.json, so nothing about one office is in the code.
// Another office drops in its own folder (boundary, municipalities, places) and sets VITE_FOCUS; with none set the map shows the whole country.
export interface Focus {
  name: string; centre: [number, number]; zoom: number; bounds: [[number, number], [number, number]];
  boundary?: { file: string; label: string; note?: string };
  municipalities?: { file: string; label: string };
  places: { name: string; lat: number; lng: number; kind: "city" | "town" | "water" }[];
  attribution: string[];
}
type Muni = { n: string; p: number[][][] };

const FOCUS = import.meta.env.VITE_FOCUS as string | undefined;
const url = (f: string) => `${import.meta.env.BASE_URL}focus/${FOCUS}/${f}`;
const get = async <T>(f: string): Promise<T> => { const r = await fetch(url(f)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json() as Promise<T>; };
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Online layers, off until chosen: the paper keeps processing local, while review and reports already need a connection.
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const baseLayers = () => ({
  "Map": L.layerGroup(),
  "Satellite (online)": L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 18, attribution: "Imagery © Esri, Maxar, Earthstar Geographics" }),
  "Ocean depth (online)": L.tileLayer(`${ESRI}/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}`, { maxNativeZoom: 13, maxZoom: 18, attribution: "Ocean basemap © Esri, GEBCO, NOAA, Garmin" }),
});

/** Adds the focus area's boundary, municipalities and place names, and a layer switcher. Resolves to the focus, or null when none is set or it fails to load. */
export async function addFocus(map: L.Map, isDead: () => boolean, attribution: L.Control.Attribution, opts: { fit: boolean; overlays?: Record<string, L.Layer> }): Promise<Focus | null> {
  const overlays: Record<string, L.Layer> = { ...opts.overlays };
  const base = baseLayers();
  base["Map"].addTo(map); // so the switcher shows which basemap is on
  const control = () => { if (!isDead()) L.control.layers(base, overlays, { position: "topright" }).addTo(map); };
  const f = FOCUS ? await get<Focus>("focus.json").catch(() => null) : null;
  if (isDead()) return null;
  if (!f) { control(); return null; }
  if (opts.fit) map.fitBounds(f.bounds);
  f.attribution.forEach((a) => attribution.addAttribution(a));

  // The seascape fill sits under the land shapes, so land hides its inland part and only the water inside the boundary shows.
  map.createPane("focusFill").style.zIndex = "140";
  map.createPane("focusLand").style.zIndex = "350"; // over online tiles, under survey areas
  const land = L.canvas({ pane: "focusLand" });
  const fills: L.Polygon[] = [];
  const [gj, munis] = await Promise.all([
    f.boundary ? get<GeoJSON.FeatureCollection>(f.boundary.file).catch(() => null) : null,
    f.municipalities ? get<Muni[]>(f.municipalities.file).catch(() => null) : null,
  ]);
  if (isDead()) return null;
  if (f.municipalities && munis) {
    const g = L.layerGroup();
    munis.forEach((x) => fills.push(L.polygon(x.p.map((r) => r.map(([lng, lat]) => [lat, lng] as L.LatLngTuple)),
      { color: "#7d8a82", weight: 1.2, fillColor: "#ece8dc", fillOpacity: 1, renderer: land, pane: "focusLand" }).bindTooltip(esc(x.n), { sticky: true }).addTo(g)));
    // On satellite or ocean tiles the land fill would hide the picture, so only the outlines stay.
    map.on("baselayerchange", (e: L.LayersControlEvent) => fills.forEach((p) => p.setStyle({ fillOpacity: e.name === "Map" ? 1 : 0, color: e.name === "Map" ? "#7d8a82" : "#ffffff" })));
    overlays[f.municipalities.label] = g.addTo(map);
  }
  if (f.boundary && gj) {
    const g = L.layerGroup();
    L.geoJSON(gj, { filter: (x) => x.properties?.kind === "area", style: { stroke: false, fillColor: "#5fb0a8", fillOpacity: 0.3 }, pane: "focusFill", interactive: false }).addTo(g);
    L.geoJSON(gj, { filter: (x) => x.properties?.kind === "seaward-line", style: { color: "#0f6f66", weight: 2.5, dashArray: "8 6" } })
      .bindTooltip(`<b>${esc(f.name)}</b>${f.boundary.note ? `<br>${esc(f.boundary.note)}` : ""}`, { sticky: true, className: "map-note" }).addTo(g);
    overlays[f.boundary.label] = g.addTo(map);
  }
  const places = L.layerGroup();
  f.places.forEach((p) => L.marker([p.lat, p.lng], {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: `map-place map-place-${p.kind}`, html: `${p.kind === "water" ? "" : "<i></i>"}<span>${esc(p.name)}</span>`, iconSize: [0, 0] }),
  }).addTo(places));
  overlays["Place names"] = places.addTo(map);
  map.on("baselayerchange", (e: L.LayersControlEvent) => map.getContainer().classList.toggle("map-imagery", e.name !== "Map"));
  control();
  return f;
}
