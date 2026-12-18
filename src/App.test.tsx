import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { initStore, setStatus, users } from "./store";

beforeEach(async () => { window.matchMedia = () => ({ matches: true }) as MediaQueryList; localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "pamo1"); window.history.pushState({}, "", "/surveys"); });

test("a signed-in user who is deactivated is signed out at the next page change", async () => {
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Surveys" })).toBeTruthy();
  setStatus(users().find((u) => u.username === "pamo1")!.id, "deactivated"); // admin acts in another tab
  fireEvent.click(screen.getAllByRole("link", { name: /Upload survey/ })[0]);
  expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
  expect(localStorage.getItem("cw_user")).toBeNull();
});
