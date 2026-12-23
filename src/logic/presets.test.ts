import { recalibrateWarning, validatePreset, type PresetForm } from "./presets";

const today = "2026-12-19";
const good: PresetForm = { name: "Tow height 1.5 m", heightM: 1.5, swathM: 2, swathRangeM: 0.1, laybackM: 6, calibratedOn: "2026-12-01", active: true };

test("a complete preset passes; a zero range and zero layback are allowed", () => {
  expect(validatePreset(good, [], today)).toEqual({});
  expect(validatePreset({ ...good, swathRangeM: 0, laybackM: 0, calibratedOn: today }, [], today)).toEqual({});
});

test("each bad or empty field is caught", () => {
  const e = validatePreset({ name: " ", heightM: NaN, swathM: 0, swathRangeM: -1, laybackM: NaN, calibratedOn: "", active: true }, [], today);
  expect(Object.keys(e).sort()).toEqual(["calibratedOn", "heightM", "laybackM", "name", "swathM", "swathRangeM"]);
});

test("limits: swath, range below the swath, real calibration date that is not in the future", () => {
  expect(validatePreset({ ...good, swathM: 200 }, [], today).swathM).toBeTruthy();
  expect(validatePreset({ ...good, swathM: Infinity }, [], today).swathM).toBeTruthy();
  expect(validatePreset({ ...good, swathRangeM: 2 }, [], today).swathRangeM).toBeTruthy();
  expect(validatePreset({ ...good, calibratedOn: "2026-12-20" }, [], today).calibratedOn).toMatch(/future/);
  expect(validatePreset({ ...good, calibratedOn: "2026-02-31" }, [], today).calibratedOn).toBeTruthy();
});

test("names are unique, ignoring case and the preset being edited", () => {
  const others = [{ id: "p1", name: "TOW height 1.5 m" }];
  expect(validatePreset(good, others, today).name).toMatch(/already/);
  expect(validatePreset(good, others, today, "p1")).toEqual({});
});

test("UC-17 4b: a swath range over 5% of the swath warns but does not refuse", () => {
  expect(recalibrateWarning({ swathM: 2, swathRangeM: 0.1 })).toBeUndefined(); // exactly 5%
  expect(recalibrateWarning({ swathM: 2.8, swathRangeM: 0.2 })).toMatch(/7.1%.*recalibrate/);
  expect(validatePreset({ ...good, swathRangeM: 0.5 }, [], today)).toEqual({});
});
