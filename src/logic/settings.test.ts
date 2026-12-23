import { AIMS_2024, DUMAS_2020 } from "./levels";
import { loadSettings, PROCESSING, validateProcessing } from "./settings";

test("defaults: AIMS (2024a), Draft every 8 s, 3 frames per second, boundary flag 10 m", () => {
  expect(PROCESSING).toEqual({ draftIntervalS: 8, sampleFps: 3, boundaryFlagM: 10 });
  expect(loadSettings(null)).toEqual({ ...AIMS_2024, ...PROCESSING });
});

test("settings saved before the processing values existed load with the defaults; saved values are kept", () => {
  expect(loadSettings(JSON.parse(JSON.stringify(DUMAS_2020)))).toEqual({ ...DUMAS_2020, ...PROCESSING });
  expect(loadSettings({ ...DUMAS_2020, draftIntervalS: 10, sampleFps: 6, boundaryFlagM: 2.5 })).toMatchObject({ id: "dumas2020", draftIntervalS: 10, sampleFps: 6, boundaryFlagM: 2.5 });
  // An unreadable value falls back alone; the others stay.
  expect(loadSettings({ ...AIMS_2024, draftIntervalS: 30, sampleFps: "fast", boundaryFlagM: 4 })).toMatchObject({ draftIntervalS: 8, sampleFps: 3, boundaryFlagM: 4 });
});

test.each([
  [{ draftIntervalS: 5, sampleFps: 1, boundaryFlagM: 0.1 }, []],
  [{ draftIntervalS: 10, sampleFps: 6, boundaryFlagM: 50 }, []],
  [{ draftIntervalS: 4, sampleFps: 0.9, boundaryFlagM: 0 }, ["draftIntervalS", "sampleFps", "boundaryFlagM"]],
  [{ draftIntervalS: 8.5, sampleFps: 6.1, boundaryFlagM: -1 }, ["draftIntervalS", "sampleFps", "boundaryFlagM"]],
  [{ draftIntervalS: NaN, sampleFps: NaN, boundaryFlagM: NaN }, ["draftIntervalS", "sampleFps", "boundaryFlagM"]],
])("validation (UC-14, Table 31): %j", (p, bad) => expect(Object.keys(validateProcessing(p)).sort()).toEqual([...bad].sort()));
