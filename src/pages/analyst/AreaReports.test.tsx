import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../../auth";
import { generateAreaReport, generateReports, initStore, reviewSurvey } from "../../store";
import AreaReports, { AreaReportView } from "./AreaReports";

vi.mock("../../LevelMap", () => ({ default: () => <div data-testid="map" /> }));
beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const mount = () => render(<AuthProvider><MemoryRouter initialEntries={["/reports"]}><Routes>
  <Route path="/reports" element={<AreaReports />} /><Route path="/reports/:rid" element={<AreaReportView />} /></Routes></MemoryRouter></AuthProvider>);
const fill = (from: string, to: string) => {
  fireEvent.change(screen.getByLabelText(/^Area/, { selector: "select" }), { target: { value: "a2" } });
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

test.each(["pamo1", "admin1"])("%s sees every report but cannot generate or export an area report", (who) => {
  const r = generateAreaReport("a2", "2026-11-01", "2026-12-31");
  reviewSurvey("sv08", "Approved", "");
  generateReports("sv08");
  localStorage.setItem("cw_user", who);
  mount();
  expect(screen.queryByRole("button", { name: "Generate area report" })).toBeNull();
  expect(screen.getByRole("link", { name: /^sv08, Site D \(demo\)/ }).getAttribute("href")).toBe("/surveys/sv08/report");
  fireEvent.click(screen.getByRole("link", { name: /^Site B \(demo\)/ }));
  expect(screen.getByRole("heading", { name: "Area report: Site B (demo)" })).toBeTruthy();
  expect(screen.getByText(`Prepared by Analyst (demo) (${r.by}), SBPS analyst`, { exact: false })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Download CSV" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Print or save as PDF" })).toBeNull();
});

test("with no survey reports the page says so", () => {
  localStorage.setItem("cw_surveys", JSON.stringify(JSON.parse(localStorage.getItem("cw_surveys")!).map(({ report: _, ...s }: { report?: unknown }) => s)));
  mount();
  expect(screen.getByText(/No survey reports yet/)).toBeTruthy();
});

test("an area report saved before the revised method (one level, Density Only allowed) still opens", async () => {
  const old = { id: "ar-old", areaId: "a6", from: "2026-11-01", to: "2026-11-30", by: "analyst1", at: "2026-11-30T00:00:00.000Z",
    header: [["Area", "Site F (demo)"]], result: [["Site level", "Density Only (Surveyed Area Below Minimum)"], ["COTS per tow segment (T), pooled", "0.67"]],
    evidence: [["Survey"], ["sv11"]], rollups: [["Surveys", "1"]], site: { level: "density_only", density: 0.03 } };
  localStorage.setItem("cw_area_reports", JSON.stringify([old]));
  render(<AuthProvider><MemoryRouter initialEntries={["/reports/ar-old"]}><Routes><Route path="/reports/:rid" element={<AreaReportView />} /></Routes></MemoryRouter></AuthProvider>);
  expect(await screen.findByText("Density Only (Surveyed Area Below Minimum)")).toBeTruthy();
  expect(screen.getByText("0.67")).toBeTruthy();
});
