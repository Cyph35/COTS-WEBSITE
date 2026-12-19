import { expectedTier } from "./tier";
import { parseGpx, haversineM } from "./gpx";
import { validateUpload, type UploadForm } from "./uploadForm";

test("only a towed video can be tier A", () => {
  const i = { hasGpx: true, hasPreset: true, pathLengthM: 150, source: "sbps" as const };
  expect(expectedTier({ ...i, filmedMethod: "tow" }).tier).toBe("A");
  expect(expectedTier({ ...i, filmedMethod: "scuba" })).toMatchObject({ tier: "B", reasons: ["GPX track given", "Not filmed by boat tow, so the area is unknown: count and path length only"] });
});
test("tier rules", () => {
  expect(expectedTier({ hasGpx: true, hasPreset: true, source: "sbps" }).tier).toBe("A");
  expect(expectedTier({ hasGpx: false, hasPreset: false, pathLengthM: 150, source: "trained_volunteer" }).tier).toBe("B");
  expect(expectedTier({ hasGpx: true, hasPreset: false, pathLengthM: 150, source: "sbps" }).tier).toBe("B");
  expect(expectedTier({ hasGpx: false, hasPreset: false, pathLengthM: 150, source: "public" }).tier).toBe("C");
  expect(expectedTier({ hasGpx: false, hasPreset: false, source: "sbps" }).tier).toBe("C");
  expect(expectedTier({ hasGpx: false, hasPreset: false, pathLengthM: 40, source: "sbps" }).reasons.join()).toMatch(/count and path length only/); // manuscript: tier B has no area or density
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

const ok: UploadForm = { areaId: "a1", sourceKind: "sbps", reporter: "", date: "2026-12-01", startTime: "08:30", filmedMethod: "tow", secchi: "8", visibility: "10", depthMin: "3", depthMax: "9",
  sections: "20", crew: "A, B", presetId: "p1", positionSource: "gpx", pathLength: "", videoCount: 1, gpxOk: true };
test("upload validation", () => {
  expect(validateUpload(ok, "2026-12-09")).toEqual({});
  const bad = validateUpload({ ...ok, areaId: "", date: "2027-01-01", depthMax: "1", sections: "2.5", crew: " , ", videoCount: 0, gpxOk: false, sourceKind: "public" }, "2026-12-09");
  expect(Object.keys(bad).sort()).toEqual(["areaId", "crew", "date", "depthMax", "positionSource", "reporter", "sections", "videoCount"]);
  expect(validateUpload({ ...ok, positionSource: "length", pathLength: "0" }, "2026-12-09").pathLength).toBeDefined();
  expect(Object.keys(validateUpload({ ...ok, startTime: "", filmedMethod: "" }, "2026-12-09")).sort()).toEqual(["filmedMethod", "startTime"]);
  expect(Object.keys(validateUpload({ ...ok, startTime: "25:00", filmedMethod: "drone" }, "2026-12-09")).sort()).toEqual(["filmedMethod", "startTime"]);
  expect(validateUpload({ ...ok, secchi: "", visibility: "", sections: "", crew: "" }, "2026-12-09")).toEqual({}); // optional in manuscript Table 12
});
