import type { Area } from "../data/seed";

// Survey area form (manuscript UC-20): name, site, polygon, depth range, reef note, status and announcement with open and close dates.
export type AreaForm = Pick<Area, "name" | "municipality" | "depthMin" | "depthMax" | "note" | "status"> &
  { polygon: [number, number][]; announcement: string; opens: string; closes: string };
export type AreaErrors = Partial<Record<"name" | "municipality" | "depth" | "status" | "polygon" | "closes", string>>;

const STATUSES: Area["status"][] = ["unpublished", "open", "closed"];
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

export function validateArea(f: AreaForm, others: Pick<Area, "id" | "name">[], editing?: string): AreaErrors {
  const e: AreaErrors = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 60) e.name = "Use 2 to 60 characters.";
  else if (others.some((a) => a.id !== editing && a.name.trim().toLowerCase() === name.toLowerCase())) e.name = "Another area already has this name.";
  if (!f.municipality.trim() || f.municipality.trim().length > 60) e.municipality = "Enter the site or municipality, at most 60 characters.";
  if (!(Number.isFinite(f.depthMin) && Number.isFinite(f.depthMax) && f.depthMin >= 0 && f.depthMin < f.depthMax && f.depthMax <= 60)) e.depth = "Depth: from 0 m, the shallow end above the deep end, at most 60 m.";
  if (!STATUSES.includes(f.status)) e.status = "Choose Unpublished, Open or Closed.";
  if (f.polygon.length > 500) e.polygon = "Use at most 500 outline points.";
  else if (new Set(f.polygon.map(String)).size < 3 || !f.polygon.every((p) => p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180))
    e.polygon = "Draw the area outline: click at least 3 points on the map.";
  if ((f.opens && !isDay(f.opens)) || (f.closes && !isDay(f.closes)) || (f.opens && f.closes && f.opens > f.closes)) e.closes = "Use real dates; the area must open on or before it closes.";
  return e;
}

// shortcut: the plain mean of the points, fine for small reef outlines; use an area-weighted centroid for large or odd shapes.
export const centroid = (p: [number, number][]) => ({
  lat: Math.round((p.reduce((n, [la]) => n + la, 0) / p.length) * 1e6) / 1e6,
  lng: Math.round((p.reduce((n, [, ln]) => n + ln, 0) / p.length) * 1e6) / 1e6,
});

// One "latitude, longitude" per line; null when any line is not exactly two numbers.
export function parsePoints(text: string): [number, number][] | null {
  const rows = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s*,\s*|\s+/).map((x) => (x === "" ? NaN : Number(x))));
  return rows.every((r) => r.length === 2 && r.every(Number.isFinite)) ? (rows as [number, number][]) : null;
}

// Ray casting on [lat, lng] points; fine for small reef polygons that do not cross the antimeridian.
export function insidePolygon([y, x]: [number, number], poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i], [yj, xj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
