import { fireEvent, render, screen } from "@testing-library/react";
import { getSettings, initStore } from "../../store";
import { AIMS_2024, DUMAS_2020, limitsOf } from "../../logic/levels";
import Settings from "./Settings";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const set = (l: RegExp, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

test("default is Dumas et al. (2020): two limits per ha, its own comparison words", () => {
  render(<Settings />);
  expect((screen.getByLabelText(/^Published threshold set/) as HTMLSelectElement).value).toBe("dumas2020");
  expect(screen.getByText("Level limits (COTS per ha)")).toBeTruthy();
  expect((screen.getByLabelText(/^Non-outbreak below/) as HTMLInputElement).value).toBe("15");
  expect((screen.getByLabelText(/^Potential outbreak up to/) as HTMLInputElement).value).toBe("100");
  expect(screen.queryByLabelText(/Established/)).toBeNull();
  expect(screen.getByText(/Non-outbreak: above 0 to below 15; Potential outbreak: from 15 to 100; Confirmed outbreak: above 100/)).toBeTruthy();
});

test("analyst changes the Dumas limits under a new name", () => {
  render(<Settings />);
  set(/^Threshold set name/, "SBPS 2027"); set(/^Non-outbreak below/, "20");
  save();
  expect(getSettings()).toMatchObject({ id: "dumas2020", name: "SBPS 2027", unit: "ha" });
  expect(limitsOf(getSettings())).toEqual([20, 100]);
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
});

test("analyst switches to AIMS (2024) and saves a renamed set", () => {
  render(<Settings />);
  set(/^Published threshold set/, "aims2024");
  expect((screen.getByLabelText(/^Threshold set name/) as HTMLInputElement).value).toBe("AIMS (2024)");
  expect(screen.getByText("Level limits (COTS per tow)")).toBeTruthy();
  set(/^Threshold set name/, "SBPS 2027"); set(/^No Outbreak up to/, "0.11");
  save();
  expect(getSettings()).toMatchObject({ id: "aims2024", name: "SBPS 2027", unit: "tow" });
  expect(limitsOf(getSettings())).toEqual([0.11, 0.22, 1]);
});

test("invalid values are shown and nothing is saved", () => {
  render(<Settings />);
  set(/^Potential outbreak up to/, "10"); set(/^Minimum sites/, "3");
  save();
  expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
  expect(getSettings()).toEqual(DUMAS_2020);
});

test("no minimum area or segment field; both are fixed and stated", () => {
  render(<Settings />);
  expect(screen.queryByLabelText(/Minimum area/)).toBeNull();
  expect(screen.queryByLabelText(/Tow segment/)).toBeNull();
  expect(screen.getByText(/the level range is the 95% interval of the count, as COTS per ha \(count × 10,000 m² ÷ surveyed area\)/)).toBeTruthy();
  set(/^Published threshold set/, "aims2024");
  expect(screen.getByText(/as COTS per tow \(count × 2,000 m² ÷ surveyed area; one tow segment is 2,000 m²\)/)).toBeTruthy();
});

test("settings saved by an older version (AIMS-shaped, with segment and minimum area keys) load as AIMS and save", () => {
  localStorage.setItem("cw_settings", JSON.stringify({ name: "SBPS 2026", limits: [0.11, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 6, period: null }));
  render(<Settings />);
  expect((screen.getByLabelText(/^Published threshold set/) as HTMLSelectElement).value).toBe("aims2024");
  expect((screen.getByLabelText(/^Threshold set name/) as HTMLInputElement).value).toBe("SBPS 2026");
  expect((screen.getByLabelText(/^No Outbreak up to/) as HTMLInputElement).value).toBe("0.11");
  save();
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
  expect(getSettings()).toMatchObject({ id: "aims2024", name: "SBPS 2026", minSites: 6, period: null, unit: "tow" });
  expect(getSettings().levels.map((l) => l.label)).toEqual(AIMS_2024.levels.map((l) => l.label));
  expect(JSON.parse(localStorage.getItem("cw_settings")!)).not.toHaveProperty("segmentM2");
});

test("reset goes back to Dumas et al. (2020)", () => {
  localStorage.setItem("cw_settings", JSON.stringify(AIMS_2024));
  render(<Settings />);
  fireEvent.click(screen.getByRole("button", { name: "Reset to Dumas et al. (2020) default" }));
  expect(getSettings()).toEqual(DUMAS_2020);
  expect((screen.getByLabelText(/^Published threshold set/) as HTMLSelectElement).value).toBe("dumas2020");
});
