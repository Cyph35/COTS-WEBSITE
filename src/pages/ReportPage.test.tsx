import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../auth";
import { generateReports, initStore } from "../store";
import ReportPage from "./ReportPage";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "analyst1"); });
const mount = (id: string) => render(<AuthProvider><MemoryRouter initialEntries={[`/surveys/${id}/report`]}><Routes><Route path="/surveys/:id/report" element={<ReportPage />} /></Routes></MemoryRouter></AuthProvider>);

test("no report yet: says so", () => {
  mount("sv04");
  expect(screen.getByText(/No report has been generated/)).toBeTruthy();
});

test("report page shows the fields and offers print and CSV", () => {
  generateReports("sv04");
  const url = vi.fn(() => "blob:x"); URL.createObjectURL = url; URL.revokeObjectURL = vi.fn();
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  mount("sv04");
  expect(screen.getByRole("heading", { name: "Crown-of-Thorns Starfish (COTS) Survey Report" })).toBeTruthy();
  expect(screen.getByText(/Report no\. sv04/)).toBeTruthy();
  for (const h of ["1. Key findings", "2. Supporting survey data", "3. Report record"]) expect(screen.getByRole("heading", { name: h })).toBeTruthy();
  expect(screen.getByText("Approved, unverified (tier B)")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Print or save as PDF" }));
  expect(print).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
  expect(url).toHaveBeenCalled();
  print.mockRestore();
});

test("tier A report: density to 3 decimals, per hectare, level row and dates in words", () => {
  mount("sv07");
  expect(screen.getByText("0.004 per 100 m² (0.40 per hectare)")).toBeTruthy();
  expect(screen.getByRole("rowheader", { name: "Site level" })).toBeTruthy();
  expect(screen.getAllByText("27 November 2026").length).toBeGreaterThan(0);
  expect(screen.getByText(/28 November 2026, 12:00 AM \(PHT\), by analyst1/)).toBeTruthy();
});

test("a new tier A report stores the site range and shows it in Table 1 with the density interval", () => {
  localStorage.setItem("cw_surveys", JSON.stringify(JSON.parse(localStorage.getItem("cw_surveys")!).map((s: { id: string }) => (s.id === "sv08" ? { ...s, status: "Approved", review: { by: "analyst2", at: "2026-12-09T00:00:00.000Z", decision: "Approved", remarks: "" } } : s))));
  generateReports("sv08");
  const saved = JSON.parse(localStorage.getItem("cw_surveys")!).find((s: { id: string }) => s.id === "sv08").report.rows as [string, string][];
  expect(saved).toContainEqual(["Site level", "Potential Outbreak to Established Outbreak"]); // a4: 10 COTS in 50,900 m², 0.19 to 0.72 per tow
  mount("sv08");
  expect(screen.getByRole("rowheader", { name: "Site level" }).nextElementSibling!.textContent).toBe("Potential Outbreak to Established Outbreak");
  expect(screen.getByRole("rowheader", { name: "Site apparent density per hectare" })).toBeTruthy();
  expect(screen.getByRole("rowheader", { name: "Site COTS per tow (T)" }).nextElementSibling!.textContent).toMatch(/95% range/);
});

test("a report saved before the revised method, with one level and the old per-segment T, still renders", () => {
  const rows: [string, string][] = [["Survey", "sv01"], ["Area", "Site A (demo)"], ["Date", "2026-11-21"], ["Tier", "A"], ["Status", "Official"], ["COTS counted", "14"],
    ["Surveyed area (m²)", "16600"], ["This survey: COTS per tow segment (T)", "1.63"], ["Site level", "Severe Outbreak"], ["Removal priority rank (%)", "92"],
    ["Threshold set", "AIMS (2024): system default threshold set"], ["Report generated", "2026-11-21T16:00:00.000Z by analyst1"]];
  localStorage.setItem("cw_surveys", JSON.stringify(JSON.parse(localStorage.getItem("cw_surveys")!).map((s: { id: string; report?: object }) => (s.id === "sv01" ? { ...s, report: { ...s.report, rows } } : s))));
  mount("sv01");
  expect(screen.getByRole("rowheader", { name: "Site level" }).nextElementSibling!.textContent).toBe("Severe Outbreak");
  expect(screen.getByRole("rowheader", { name: "COTS per tow segment (T)" }).nextElementSibling!.textContent).toBe("1.63");
  expect(screen.queryByRole("rowheader", { name: "Site COTS per tow (T)" })).toBeNull();
});

test("tier C report shows COTS per minute of footage and no level", () => {
  generateReports("sv06");
  mount("sv06");
  expect(screen.getByRole("rowheader", { name: "COTS per minute of footage" }).nextElementSibling!.textContent).toBe("0.79");
  expect(screen.getByText(/0\.79 per minute of footage/)).toBeTruthy();
});
