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
