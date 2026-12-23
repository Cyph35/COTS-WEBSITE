import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../auth";
import { addSurvey, auditLog, initStore, surveys } from "../store";
import { SURVEYS } from "../data/seed";
import SurveyPage from "./SurveyPage";

beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = (user: string, id = "sv08") => {
  localStorage.setItem("cw_user", user);
  render(<AuthProvider><MemoryRouter initialEntries={[`/surveys/${id}`]}><Routes><Route path="/surveys/:id" element={<SurveyPage />} /></Routes></MemoryRouter></AuthProvider>);
};

test("analyst approves a Pending Review survey from its page", () => {
  mount("analyst1");
  fireEvent.change(screen.getByLabelText(/^Remarks/), { target: { value: "Looks right." } });
  fireEvent.click(screen.getByRole("button", { name: "Approve survey" }));
  expect(surveys().find((s) => s.id === "sv08")!.status).toBe("Official");
  expect(screen.getByRole("status").textContent).toBe("Survey sv08 approved and Official. Its report is ready.");
  expect(screen.getByRole("link", { name: "View report (PDF)" }).getAttribute("href")).toBe("/surveys/sv08/report");
  expect(screen.queryByRole("button", { name: "Approve survey" })).toBeNull();
  expect(auditLog()[0].action).toBe("Survey approved");
});

test("reject without remarks shows the error and changes nothing", () => {
  mount("analyst1");
  fireEvent.click(screen.getByRole("button", { name: "Reject survey" }));
  expect(screen.getByRole("alert").textContent).toMatch(/remarks/i);
  expect(surveys().find((s) => s.id === "sv08")!.status).toBe("Pending Review");
});

test("PAMO sees no review buttons", () => {
  mount("pamo1");
  expect(screen.queryByRole("button", { name: "Approve survey" })).toBeNull();
});

test("a reviewed survey shows who decided and the remarks", () => {
  mount("analyst1");
  fireEvent.change(screen.getByLabelText(/^Remarks/), { target: { value: "Video too dark." } });
  fireEvent.click(screen.getByRole("button", { name: "Reject survey" }));
  expect(screen.getByText("Video too dark.")).toBeTruthy();
  expect(screen.getAllByText(/analyst1/).length).toBeGreaterThan(0);
});

test("PAMO opens Draft from the survey page", () => {
  mount("pamo1");
  fireEvent.click(screen.getByRole("button", { name: "Open Draft" }));
  expect(surveys().find((s) => s.id === "sv08")!.status).toBe("Editing");
});

test("approving tier B makes the report in the same step; no separate Generate reports button", () => {
  mount("analyst1", "sv10");
  fireEvent.click(screen.getByRole("button", { name: "Approve survey" }));
  expect(surveys().find((s) => s.id === "sv10")!).toMatchObject({ status: "Approved", report: { by: "analyst1" } });
  expect(screen.getByRole("status").textContent).toMatch(/unverified \(tier B\)/);
  expect(screen.getByRole("link", { name: "View report (PDF)" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Generate reports" })).toBeNull();
});

test("a rejected survey offers no report", () => {
  mount("analyst1");
  fireEvent.change(screen.getByLabelText(/^Remarks/), { target: { value: "Too dark." } });
  fireEvent.click(screen.getByRole("button", { name: "Reject survey" }));
  expect(screen.queryByRole("link", { name: "View report (PDF)" })).toBeNull();
});

test("Simulate failure shows the reason; the volunteer who uploaded it and PAMO can reprocess (Table 33, UC-06)", () => {
  localStorage.setItem("cw_user", "volunteer1");
  const id = addSurvey({ ...SURVEYS[0], status: "Uploaded", cots: 0, segments: undefined, areaM2: undefined }).id;
  mount("volunteer1", id);
  fireEvent.click(screen.getByRole("button", { name: /Simulate failure/ }));
  expect(screen.getByRole("heading", { name: "Processing failed" })).toBeTruthy();
  expect(screen.getByText(/could not be decoded/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reprocess" }));
  expect(surveys().find((s) => s.id === id)!.status).toBe("Processing");
  fireEvent.click(screen.getByRole("button", { name: /Simulate failure/ }));
  cleanup();
  mount("pamo1", id);
  fireEvent.click(screen.getByRole("button", { name: "Reprocess" }));
  expect(surveys().find((s) => s.id === id)!.status).toBe("Processing");
  expect(screen.getByRole("button", { name: /Run processing/ })).toBeTruthy();
  expect(auditLog()[0].action).toBe("Survey reprocessed");
});

test("tier C shows COTS per minute of footage once processed (FR-23)", () => {
  mount("analyst1", "sv06");
  expect(screen.getByText("COTS per minute of footage")).toBeTruthy();
  expect(screen.getByText((11 / 14).toFixed(2))).toBeTruthy();
  cleanup();
  mount("analyst1", "sv08");
  expect(screen.queryByText("COTS per minute of footage")).toBeNull();
});

test("an unreviewed tier A survey shows the provisional range it is given, labeled Unreviewed; not after approval", () => {
  const show = (id: string) => { localStorage.setItem("cw_user", "pamo1"); render(<AuthProvider><MemoryRouter initialEntries={[`/surveys/${id}`]}><Routes><Route path="/surveys/:id" element={<SurveyPage provisional={() => "Potential to Established"} />} /></Routes></MemoryRouter></AuthProvider>); };
  show("sv08");
  expect(screen.getByRole("heading", { name: /Provisional level\s*Unreviewed/ })).toBeTruthy();
  expect(screen.getByText("Potential to Established")).toBeTruthy();
  cleanup();
  show("sv01");
  expect(screen.queryByText("Potential to Established")).toBeNull();
});

test("the survey page shows how it was filmed, the depth, the mean speed and the flags", () => {
  localStorage.setItem("cw_user", "pamo1");
  const gpx = { name: "t.gpx", points: 10, distanceM: 1800, start: "2026-12-01T01:00:00Z", end: "2026-12-01T01:30:00Z" };
  const id = addSurvey({ ...SURVEYS[0], status: "Uploaded", details: { ...SURVEYS[0].details!, depthM: 30, gpx } }).id;
  mount("pamo1", id);
  expect(screen.getByText("Boat tow")).toBeTruthy();
  expect(screen.getByText("30 m")).toBeTruthy();
  expect(screen.getByText("1.00 m/s (1.9 knots, 3.6 km/h)")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Flagged for the analyst" })).toBeTruthy();
  expect(screen.getByText("Depth of 30 m is outside the area's depth range (3 to 12 m)")).toBeTruthy();
  cleanup();
  mount("pamo1", "sv10");
  expect(screen.queryByRole("heading", { name: "Flagged for the analyst" })).toBeNull();
  expect(screen.getByText("1,050 m, from declared length")).toBeTruthy();
});
