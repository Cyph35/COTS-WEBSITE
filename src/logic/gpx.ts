export interface GpxSummary { points: number; distanceM: number; start?: string; end?: string }

const R = 6371008.8;
export function haversineM(a: [number, number], b: [number, number]): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Reads track points of a GPX file. Throws a plain-language Error when the file cannot be used. */
export function parseGpx(xml: string): GpxSummary {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("This is not a valid GPX file.");
  const pts = [...doc.getElementsByTagName("trkpt")].map((p) => ({
    ll: [Number(p.getAttribute("lat")), Number(p.getAttribute("lon"))] as [number, number],
    t: p.getElementsByTagName("time")[0]?.textContent ?? undefined,
  })).filter((p) => Number.isFinite(p.ll[0]) && Number.isFinite(p.ll[1]));
  if (pts.length < 2) throw new Error("The GPX file needs at least 2 track points.");
  const distanceM = pts.slice(1).reduce((s, p, i) => s + haversineM(pts[i].ll, p.ll), 0);
  const times = pts.map((p) => p.t).filter(Boolean) as string[];
  return { points: pts.length, distanceM, start: times[0], end: times[times.length - 1] };
}

// 3.4.3: boat tows at 2 knots, maximum 4 knots. 1 knot = 1,852 m per hour.
export const KNOT_MS = 1852 / 3600;
export const MAX_SPEED_MS = 4 * KNOT_MS;
/** Mean speed along the path (3.5.2): track distance ÷ time from first to last fix, in m/s; undefined without both times. */
export function meanSpeed(g: { distanceM: number; start?: string; end?: string }): number | undefined {
  const s = (Date.parse(g.end ?? "") - Date.parse(g.start ?? "")) / 1000;
  return s > 0 ? g.distanceM / s : undefined;
}
export const speedText = (ms: number) => `${ms.toFixed(2)} m/s (${(ms / KNOT_MS).toFixed(1)} knots, ${(ms * 3.6).toFixed(1)} km/h)`;
