import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../auth";
import { auditLog, initStore, surveys } from "../store";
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
  expect(surveys().find((s) => s.id === "sv08")!.status).toBe("Approved");
  expect(screen.getByRole("status").textContent).toMatch(/approved/i);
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

test("analyst generates reports for an Approved survey and lands on the report", () => {
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
  localStorage.setItem("cw_user", "analyst1");
  render(<AuthProvider><MemoryRouter initialEntries={["/surveys/sv04"]}><Routes><Route path="/surveys/:id" element={<SurveyPage />} /><Route path="/surveys/:id/report" element={<p>report page</p>} /></Routes></MemoryRouter></AuthProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Generate reports" }));
  expect(surveys().find((s) => s.id === "sv04")!.report).toBeTruthy();
  expect(screen.getByText("report page")).toBeTruthy();
});
