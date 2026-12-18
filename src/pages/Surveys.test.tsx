import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { initStore } from "../store";
import Surveys from "./Surveys";

beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = (url = "/surveys") => render(<MemoryRouter initialEntries={[url]}><Surveys /></MemoryRouter>);
const ids = () => screen.getAllByRole("link").map((l) => l.textContent);

test("lists all 11 seed surveys, newest first", () => {
  mount();
  expect(ids()).toHaveLength(11);
  expect(ids()[0]).toBe("sv08");
});

test("status and site filters narrow the rows, together and from the URL", () => {
  mount("/surveys?status=Pending%20Review");
  expect(ids().sort()).toEqual(["sv08", "sv10"]);
  fireEvent.change(screen.getByLabelText("Site"), { target: { value: "a5" } });
  expect(ids()).toEqual(["sv10"]);
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "Rejected" } });
  expect(screen.getByText("No surveys match these filters.")).toBeTruthy();
});

test("full order is newest first, and unknown URL values fall back to All", () => {
  mount("/surveys?status=Bogus&site=zz");
  expect(ids()).toEqual(["sv08", "sv10", "sv06", "sv04", "sv07", "sv01", "sv03", "sv05", "sv11", "sv09", "sv02"]);
  expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe("");
});
