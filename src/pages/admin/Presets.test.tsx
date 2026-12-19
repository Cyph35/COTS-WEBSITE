import { fireEvent, render, screen, within } from "@testing-library/react";
import { auditLog, initStore, presets } from "../../store";
import Presets from "./Presets";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "admin1"); });
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("lists presets with the section length worked out from the swath", () => {
  render(<Presets />);
  const row = within(screen.getByText("Tow height 1.5 m").closest("tr")!);
  expect(row.getByText("50 m")).toBeTruthy(); // 100 / 2.0 m swath
  expect(row.getByText("Active")).toBeTruthy();
});

test("adds a preset: errors first, then saved and logged", () => {
  render(<Presets />);
  fireEvent.click(screen.getByRole("button", { name: "Add preset" }));
  fireEvent.click(screen.getByRole("button", { name: "Save preset" }));
  expect(screen.getAllByRole("alert").length).toBe(6); // empty numbers are errors, not zeros
  type(/^Name/, "Tow height 3 m"); type(/^Camera height/, "3"); type(/^Swath width/, "4"); type(/^Range of/, "0.2"); type(/^Cable layback/, "8"); type(/^Calibrated on/, "2026-12-01");
  fireEvent.click(screen.getByRole("button", { name: "Save preset" }));
  expect(presets().at(-1)).toMatchObject({ name: "Tow height 3 m", heightM: 3, swathM: 4, swathRangeM: 0.2, laybackM: 8, calibratedOn: "2026-12-01", active: true });
  expect(auditLog()[0].action).toBe("Height preset created");
});

test("edit keeps the id and can make a preset inactive", () => {
  render(<Presets />);
  fireEvent.click(screen.getByRole("button", { name: "Edit Tow height 1.5 m" }));
  type(/^Swath width/, "2.5");
  expect(screen.getByText(/40 m of track/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/^Active/));
  fireEvent.click(screen.getByRole("button", { name: "Save preset" }));
  expect(presets()[0]).toMatchObject({ id: "p1", swathM: 2.5, active: false });
  expect(screen.getByText("Inactive")).toBeTruthy();
});
