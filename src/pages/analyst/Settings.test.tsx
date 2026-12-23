import { fireEvent, render, screen } from "@testing-library/react";
import { auditLog, getSettings, initStore } from "../../store";
import { AIMS_2024, DUMAS_2020, limitsOf } from "../../logic/levels";
import { PROCESSING } from "../../logic/settings";
import Settings from "./Settings";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const set = (l: RegExp, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
const value = (l: RegExp) => (screen.getByLabelText(l) as HTMLInputElement).value;

test("default is AIMS (2024a): three limits per tow, the manuscript's name, and the processing defaults", () => {
  render(<Settings />);
  expect(value(/^Published threshold set/)).toBe("aims2024");
  expect(screen.getByRole("option", { name: "AIMS (2024a), COTS per tow (system default)" })).toBeTruthy();
  expect(value(/^Threshold set name/)).toBe("AIMS (2024a): system default threshold set");
  expect(screen.getByText("Level limits (COTS per tow)")).toBeTruthy();
  expect([value(/^No Outbreak up to/), value(/^Potential Outbreak up to/), value(/^Established Outbreak up to/)]).toEqual(["0.1", "0.22", "1"]);
  expect([value(/^Draft interval/), value(/^Processing sampling rate/), value(/^Boundary flag distance/)]).toEqual(["8", "3", "10"]);
});

test("analyst switches to Dumas et al. (2020) and changes its limits under a new name", () => {
  render(<Settings />);
  set(/^Published threshold set/, "dumas2020");
  expect(value(/^Threshold set name/)).toBe("Dumas et al. (2020)");
  expect(screen.getByText("Level limits (COTS per ha)")).toBeTruthy();
  expect(screen.queryByLabelText(/Established/)).toBeNull();
  expect(screen.getByText(/Non-outbreak: above 0 to below 15; Potential outbreak: from 15 to 100; Confirmed outbreak: above 100/)).toBeTruthy();
  set(/^Threshold set name/, "SBPS 2027"); set(/^Non-outbreak below/, "20");
  save();
  expect(getSettings()).toMatchObject({ id: "dumas2020", name: "SBPS 2027", unit: "ha" });
  expect(limitsOf(getSettings())).toEqual([20, 100]);
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
});

test("analyst changes the AIMS limits and the processing values; the audit names them", () => {
  render(<Settings />);
  set(/^Threshold set name/, "SBPS 2027"); set(/^No Outbreak up to/, "0.11");
  set(/^Draft interval/, "5"); set(/^Processing sampling rate/, "2.5"); set(/^Boundary flag distance/, "4");
  save();
  expect(getSettings()).toMatchObject({ id: "aims2024", name: "SBPS 2027", unit: "tow", draftIntervalS: 5, sampleFps: 2.5, boundaryFlagM: 4 });
  expect(limitsOf(getSettings())).toEqual([0.11, 0.22, 1]);
  expect(auditLog()[0].details).toMatch(/Draft interval 5 s; sampling 2.5 fps; boundary flag 4 m$/);
});

test("changed values under the published name are refused", () => {
  render(<Settings />);
  set(/^No Outbreak up to/, "0.11");
  save();
  expect(screen.getByText(/Changed values need a new name/)).toBeTruthy();
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING });
});

test("invalid values are shown and nothing is saved", () => {
  render(<Settings />);
  set(/^Potential Outbreak up to/, "0.05"); set(/^Minimum sites/, "3");
  save();
  expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING });
});

test.each([
  [/^Draft interval/, "4", /5 to 10/], [/^Draft interval/, "11", /5 to 10/], [/^Draft interval/, "7.5", /whole number/], [/^Draft interval/, "", /5 to 10/],
  [/^Processing sampling rate/, "0.5", /1 to 6/], [/^Processing sampling rate/, "7", /1 to 6/],
  [/^Boundary flag distance/, "0", /positive/], [/^Boundary flag distance/, "-2", /positive/],
] as const)("processing value %s = %j is refused", (field, v, msg) => {
  render(<Settings />);
  set(field, v);
  save();
  expect(screen.getByText(msg)).toBeTruthy();
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING });
});

test("no minimum area or segment field; both are fixed and stated", () => {
  render(<Settings />);
  expect(screen.queryByLabelText(/Minimum area/)).toBeNull();
  expect(screen.queryByLabelText(/Tow segment/)).toBeNull();
  expect(screen.getByText(/as COTS per tow \(count × 2,000 m² ÷ surveyed area; one tow segment is 2,000 m²\)/)).toBeTruthy();
  set(/^Published threshold set/, "dumas2020");
  expect(screen.getByText(/the level range is the 95% interval of the count, as COTS per ha \(count × 10,000 m² ÷ surveyed area\)/)).toBeTruthy();
});

test("settings saved by an older version (AIMS-shaped, with segment and minimum area keys) load as AIMS and save with the processing defaults", () => {
  localStorage.setItem("cw_settings", JSON.stringify({ name: "SBPS 2026", limits: [0.11, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 6, period: null }));
  render(<Settings />);
  expect(value(/^Published threshold set/)).toBe("aims2024");
  expect(value(/^Threshold set name/)).toBe("SBPS 2026");
  expect(value(/^No Outbreak up to/)).toBe("0.11");
  save();
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
  expect(getSettings()).toMatchObject({ id: "aims2024", name: "SBPS 2026", minSites: 6, period: null, unit: "tow", ...PROCESSING });
  expect(getSettings().levels.map((l) => l.label)).toEqual(AIMS_2024.levels.map((l) => l.label));
  expect(JSON.parse(localStorage.getItem("cw_settings")!)).not.toHaveProperty("segmentM2");
});

test("reset goes back to AIMS (2024a) and the processing defaults", () => {
  localStorage.setItem("cw_settings", JSON.stringify({ ...DUMAS_2020, draftIntervalS: 6, sampleFps: 5, boundaryFlagM: 3 }));
  render(<Settings />);
  expect(value(/^Published threshold set/)).toBe("dumas2020");
  expect(value(/^Draft interval/)).toBe("6");
  fireEvent.click(screen.getByRole("button", { name: "Reset to the system default (AIMS (2024a))" }));
  expect(getSettings()).toEqual({ ...AIMS_2024, ...PROCESSING });
  expect(value(/^Published threshold set/)).toBe("aims2024");
  expect(value(/^Draft interval/)).toBe("8");
});
