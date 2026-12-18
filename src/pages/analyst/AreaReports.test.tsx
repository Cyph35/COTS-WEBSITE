import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../../auth";
import { initStore } from "../../store";
import AreaReports, { AreaReportView } from "./AreaReports";

vi.mock("../../LevelMap", () => ({ default: () => <div data-testid="map" /> }));
beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const mount = () => render(<AuthProvider><MemoryRouter initialEntries={["/reports"]}><Routes>
  <Route path="/reports" element={<AreaReports />} /><Route path="/reports/:rid" element={<AreaReportView />} /></Routes></MemoryRouter></AuthProvider>);
const fill = (from: string, to: string) => {
  fireEvent.change(screen.getByLabelText(/^Area/), { target: { value: "a2" } });
  fireEvent.change(screen.getByLabelText(/^From/), { target: { value: from } });
  fireEvent.change(screen.getByLabelText(/^To/), { target: { value: to } });
  fireEvent.click(screen.getByRole("button", { name: "Generate area report" }));
};

test("generates the area report and shows every section", () => {
  mount();
  fill("2026-11-01", "2026-12-31");
  expect(screen.getByRole("heading", { name: "Area report: Site B (demo)" })).toBeTruthy();
  for (const h of ["Result", "Evidence", "Roll-ups", "Sign-off"]) expect(screen.getByRole("heading", { name: h })).toBeTruthy();
  expect(screen.getByTestId("map")).toBeTruthy();
  expect(screen.getByText("Unverified (tier B)")).toBeTruthy();
  expect(screen.getByText(/Prepared by Analyst \(demo\)/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Download CSV" })).toBeTruthy();
});

test("no approved survey in the period: message, nothing saved", () => {
  mount();
  fill("2025-01-01", "2025-12-31");
  expect(screen.getByRole("alert").textContent).toMatch(/no approved survey/i);
  expect(screen.getByText("No area reports yet.")).toBeTruthy();
});
