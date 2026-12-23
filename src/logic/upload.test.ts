import { expectedTier, MIN_PATH_M, uploadFlags } from "./tier";
import { parseGpx, haversineM, meanSpeed, speedText } from "./gpx";
import { parsePoint, validateUpload, type UploadForm } from "./uploadForm";
import { AREAS } from "../data/seed";

const sbps = { hasGpx: true, hasPreset: true, pathLengthM: 150, source: "sbps" as const };
test("D6: tier A is a tow, snorkel or scuba video with a GPX track and a height preset; other methods fall to B", () => {
  for (const m of ["tow", "snorkel", "scuba"]) expect(expectedTier({ ...sbps, filmedMethod: m }).tier).toBe("A");
  expect(expectedTier({ ...sbps, filmedMethod: "other" })).toMatchObject({ tier: "B", reasons: ["GPX track given", "Not filmed by boat tow, snorkel or scuba, so the area is unknown: count and path length only"] });
  expect(expectedTier({ ...sbps, hasPreset: false }).tier).toBe("B"); // track, no preset: the track length is the path of tier B
});
test("tier A and B need a trained account (3.4.3, FR-21); an untrained report with a path is flagged (Table 31)", () => {
  expect(expectedTier({ ...sbps, source: "public" })).toMatchObject({ tier: "C", flag: "Not from a trained account: kept at tier C" });
  expect(expectedTier({ ...sbps, source: "trained_volunteer", untrained: true })).toMatchObject({ tier: "C", reasons: [expect.stringMatching(/not marked as trained/)] });
  expect(expectedTier({ hasGpx: false, hasPreset: false, source: "public" }).flag).toBeUndefined(); // no path: nothing to downgrade
  expect(expectedTier({ ...sbps, source: "trained_volunteer" }).tier).toBe("A");
});
test("tier B needs a path of at least 100 m; a shorter one is tier C with a flag (Table 31)", () => {
  const b = { hasGpx: false, hasPreset: false, source: "trained_volunteer" as const };
  expect(MIN_PATH_M).toBe(100);
  expect(expectedTier({ ...b, pathLengthM: 100 }).tier).toBe("B");
  expect(expectedTier({ ...b, pathLengthM: 99 })).toMatchObject({ tier: "C", flag: "Path of 99 m is shorter than the 100 m minimum for tier B: kept at tier C" });
  expect(expectedTier({ ...b, hasGpx: true, pathLengthM: 60 }).tier).toBe("C");
  expect(expectedTier({ ...b })).toMatchObject({ tier: "C", reasons: ["No GPX track and no known path length"] });
  expect(expectedTier({ ...b, pathLengthM: 150 }).reasons.join()).toMatch(/count and path length only/); // tier B has no area or density
});
test("automatic checks flag depth, points and speed outside the area; nothing is refused (FR-24)", () => {
  const a1 = AREAS[0]; // 3 to 12 m, polygon around 5.86, 124.98
  expect(uploadFlags({ depthM: 6, startPoint: [5.86, 124.98], endPoint: [5.861, 124.981] }, a1)).toEqual([]);
  expect(uploadFlags({ depthM: 12 }, a1)).toEqual([]); // the range ends are inside
  expect(uploadFlags({ depthM: 20, startPoint: [5.9, 124.98], endPoint: [5.86, 124.98] }, a1)).toEqual([
    "Depth of 20 m is outside the area's depth range (3 to 12 m)", "Start point lies outside the area polygon"]);
  const fast = { distanceM: 8200, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:33:00Z" }; // 4.1 m/s, about 8 knots
  expect(uploadFlags({ gpx: fast }, a1)).toEqual(["Mean speed along the GPX track is above the 4-knot maximum"]);
  expect(uploadFlags({ gpx: { ...fast, distanceM: 2000 } }, a1)).toEqual([]);
});
test("mean speed is track distance over the time from first to last fix, in m/s, knots and km/h (3.5.2)", () => {
  expect(meanSpeed({ distanceM: 1800, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:30:00Z" })).toBe(1);
  expect(meanSpeed({ distanceM: 1800 })).toBeUndefined();
  expect(meanSpeed({ distanceM: 1800, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:00:00Z" })).toBeUndefined();
  expect(speedText(1)).toBe("1.00 m/s (1.9 knots, 3.6 km/h)");
});
test("a point is latitude, longitude", () => {
  expect(parsePoint("5.86, 124.98")).toEqual([5.86, 124.98]);
  expect(parsePoint("5.86")).toBeNull(); expect(parsePoint("95, 124")).toBeNull(); expect(parsePoint("1,2\n3,4")).toBeNull();
});

const gpx = `<gpx><trk><trkseg>
<trkpt lat="5.9000" lon="125.1000"><time>2026-12-01T01:00:00Z</time></trkpt>
<trkpt lat="5.9009" lon="125.1000"><time>2026-12-01T01:01:00Z</time></trkpt></trkseg></trk></gpx>`;
test("gpx distance and time", () => {
  const g = parseGpx(gpx);
  expect(g.points).toBe(2);
  expect(g.distanceM).toBeGreaterThan(99); expect(g.distanceM).toBeLessThan(101); // 0.0009 deg of latitude is about 100 m
  expect(g.start).toBe("2026-12-01T01:00:00Z");
  expect(haversineM([0, 0], [0, 0])).toBe(0);
});
test("gpx errors are plain", () => {
  expect(() => parseGpx("not xml <")).toThrow(/valid GPX/);
  expect(() => parseGpx("<gpx><trk><trkseg><trkpt lat='1' lon='1'/></trkseg></trk></gpx>")).toThrow(/2 track points/);
});

const ok: UploadForm = { areaId: "a1", sourceKind: "sbps", reporter: "", date: "2026-12-01", startTime: "08:30", filmedMethod: "tow", depth: "6", cameraModel: "", startPoint: "", endPoint: "", note: "", secchi: "8", visibility: "10", depthMin: "3", depthMax: "9",
  sections: "20", crew: "A, B", presetId: "p1", positionSource: "gpx", pathLength: "", videoCount: 1, gpxOk: true };
test("upload validation", () => {
  expect(validateUpload(ok, "2026-12-09")).toEqual({});
  const bad = validateUpload({ ...ok, areaId: "", date: "2027-01-01", depthMax: "1", sections: "2.5", crew: " , ", videoCount: 0, gpxOk: false, sourceKind: "public" }, "2026-12-09");
  expect(Object.keys(bad).sort()).toEqual(["areaId", "crew", "date", "depthMax", "positionSource", "reporter", "sections", "videoCount"]);
  expect(validateUpload({ ...ok, positionSource: "length", pathLength: "0" }, "2026-12-09").pathLength).toBeDefined();
  expect(Object.keys(validateUpload({ ...ok, startTime: "", filmedMethod: "" }, "2026-12-09")).sort()).toEqual(["filmedMethod", "startTime"]);
  expect(Object.keys(validateUpload({ ...ok, startTime: "25:00", filmedMethod: "drone" }, "2026-12-09")).sort()).toEqual(["filmedMethod", "startTime"]);
  expect(validateUpload({ ...ok, secchi: "", visibility: "", sections: "", crew: "", depthMin: "", depthMax: "" }, "2026-12-09")).toEqual({}); // optional in manuscript Table 12
});
test("Table 31: depth is required, depths and Secchi must be positive, optional details are checked when given", () => {
  expect(Object.keys(validateUpload({ ...ok, depth: "" }, "2026-12-09"))).toEqual(["depth"]);
  expect(Object.keys(validateUpload({ ...ok, depth: "0", secchi: "0", visibility: "-1", depthMin: "0" }, "2026-12-09")).sort()).toEqual(["depth", "depthMin", "secchi", "visibility"]);
  expect(Object.keys(validateUpload({ ...ok, depthMax: "" }, "2026-12-09"))).toEqual(["depthMax"]); // both ends of the range, or neither
  expect(Object.keys(validateUpload({ ...ok, startPoint: "north", endPoint: "5.86 124.98", note: "x".repeat(301) }, "2026-12-09")).sort()).toEqual(["note", "startPoint"]);
  expect(validateUpload({ ...ok, depth: "40" }, "2026-12-09")).toEqual({}); // outside the area's range: flagged by the store, not refused
});
