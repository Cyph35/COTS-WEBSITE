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
