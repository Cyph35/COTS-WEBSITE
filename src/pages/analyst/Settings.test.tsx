import { fireEvent, render, screen } from "@testing-library/react";
import { getSettings, initStore } from "../../store";
import Settings from "./Settings";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const set = (l: RegExp, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });

test("analyst saves a renamed threshold set", () => {
  render(<Settings />);
  set(/^Threshold set name/, "SBPS 2027"); set(/^No Outbreak up to/, "0.11");
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(getSettings()).toMatchObject({ name: "SBPS 2027", limits: [0.11, 0.22, 1] });
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
});

test("invalid values are shown and nothing is saved", () => {
  render(<Settings />);
  set(/^Potential Outbreak up to/, "0.05"); set(/^Minimum sites/, "3");
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(2);
  expect(getSettings().limits).toEqual([0.1, 0.22, 1]);
});

test("no minimum area or segment field; both are fixed and stated", () => {
  render(<Settings />);
  expect(screen.queryByLabelText(/Minimum area/)).toBeNull();
  expect(screen.queryByLabelText(/Tow segment/)).toBeNull();
  expect(screen.getByText(/one tow segment is 2,000 m², and the level range is the 95% interval/)).toBeTruthy();
});

test("settings saved by an older version, with segment and minimum area keys, still load and save", () => {
  localStorage.setItem("cw_settings", JSON.stringify({ name: "SBPS 2026", limits: [0.11, 0.22, 1], segmentM2: 2000, minAreaM2: 20000, minSites: 6, period: null }));
  render(<Settings />);
  expect((screen.getByLabelText(/^Threshold set name/) as HTMLInputElement).value).toBe("SBPS 2026");
  fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
  expect(screen.getByRole("status").textContent).toMatch(/Saved/);
  expect(getSettings()).toEqual({ name: "SBPS 2026", limits: [0.11, 0.22, 1], minSites: 6, period: null });
});
