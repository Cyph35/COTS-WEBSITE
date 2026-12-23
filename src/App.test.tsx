import { fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { initStore, setStatus, users } from "./store";

beforeEach(async () => { window.matchMedia = () => ({ matches: true }) as MediaQueryList; localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "pamo1"); window.history.pushState({}, "", "/surveys"); });

test("a signed-in user who is deactivated is signed out at the next page change", async () => {
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Surveys" })).toBeTruthy();
  localStorage.setItem("cw_user", "admin1"); // admin acts in another tab
  setStatus(users().find((u) => u.username === "pamo1")!.id, "deactivated");
  localStorage.setItem("cw_user", "pamo1");
  fireEvent.click(screen.getAllByRole("link", { name: /Upload survey/ })[0]);
  expect(await screen.findByRole("button", { name: "Sign in" })).toBeTruthy();
  expect(localStorage.getItem("cw_user")).toBeNull();
});

test("a user who must change the password sees only the change-password page until done", async () => {
  const { createStaff } = await import("./store");
  localStorage.setItem("cw_user", "admin1");
  const { tempPassword } = await createStaff({ name: "Juan Cruz", email: "j@example.org", org: "PAMO", location: "Alabel", username: "juan.cruz", role: "pamo" });
  localStorage.setItem("cw_user", "juan.cruz");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Set your password" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Surveys/ })).toBeNull();
  fireEvent.change(screen.getByLabelText("Temporary password"), { target: { value: tempPassword } });
  fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: "newpass123" } });
  fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "newpass123" } });
  fireEvent.click(screen.getByRole("button", { name: "Save password" }));
  expect(await screen.findByRole("heading", { name: "Surveys" })).toBeTruthy();
});

test("a damaged surveys value does not crash the Surveys page", async () => {
  localStorage.setItem("cw_surveys", "{not json");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Surveys" })).toBeTruthy();
});

test("with no accounts every page shows the first-administrator screen; creating one signs in", async () => {
  const { startFresh } = await import("./store");
  startFresh();
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Create the first administrator" })).toBeTruthy();
  const set = (l: RegExp, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
  set(/^Full name/, "Office Head"); set(/^Email/, "head@example.org"); set(/^Organization/, "PAMO"); set(/^Municipality/, "Alabel");
  set(/^Username/, "head"); set(/^Password/, "headpass1"); set(/^Confirm password/, "headpass1");
  fireEvent.click(screen.getByRole("button", { name: "Create administrator" }));
  expect(await screen.findByRole("heading", { name: "Surveys" })).toBeTruthy();
  expect(screen.getAllByText("Office Head").length).toBeGreaterThan(0);
});

test("PAMO and administrators open Reports from the menu; volunteers do not", async () => {
  for (const [who, ok] of [["pamo1", true], ["admin1", true], ["volunteer1", false]] as const) {
    localStorage.setItem("cw_user", who);
    window.history.pushState({}, "", "/reports");
    const { unmount } = render(<App />);
    if (ok) {
      expect(await screen.findByRole("heading", { name: "Reports" })).toBeTruthy();
      expect(screen.getAllByRole("link", { name: "Reports" }).length).toBeGreaterThan(0);
    } else expect(await screen.findByText("Your role does not have access to this page.")).toBeTruthy();
    unmount();
  }
});
