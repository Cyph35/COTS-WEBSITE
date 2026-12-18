import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "../auth";
import { initStore, openDraft, surveys } from "../store";
import DraftPage from "./DraftPage";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "pamo1"); });
const mount = () => render(<AuthProvider><MemoryRouter initialEntries={["/surveys/sv08/draft"]}><Routes>
  <Route path="/surveys/:id/draft" element={<DraftPage />} /><Route path="/surveys/:id" element={<p>survey page</p>} /></Routes></MemoryRouter></AuthProvider>);
const sv08 = () => surveys().find((s) => s.id === "sv08")!;

test("not in Draft: page says so and offers the survey page", () => {
  mount();
  expect(screen.getByText(/not open in Draft/)).toBeTruthy();
});

test("removing a model box lowers the count; drawing a box with two clicks adds one", () => {
  openDraft("sv08");
  mount();
  expect(screen.getByText(/Survey count: 9 COTS/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Remove box 1 (model)" }));
  expect(sv08().cots).toBe(8);
  expect(screen.getByText(/Survey count: 8 COTS/)).toBeTruthy();
  const frame = screen.getByRole("img", { name: /Frame 1 of 13/ }).parentElement!;
  frame.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 150, right: 200, bottom: 150, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.change(screen.getByLabelText(/^Remarks/), { target: { value: "missed one" } });
  fireEvent.click(frame, { clientX: 20, clientY: 15 });
  fireEvent.click(frame, { clientX: 60, clientY: 45 });
  expect(sv08().frames![0].boxes.at(-1)).toMatchObject({ x: 10, y: 10, w: 20, h: 20, by: "pamo1" });
  expect(sv08().cots).toBe(9);
  expect(screen.getByRole("button", { name: "Remove box 1 (drawn by pamo1)" })).toBeTruthy();
});

test("next frame and finish editing", () => {
  openDraft("sv08");
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Next frame" }));
  expect(screen.getByRole("img", { name: /Frame 2 of 13/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Finish editing" }));
  expect(sv08().status).toBe("Pending Review");
  expect(screen.getByText("survey page")).toBeTruthy();
});
