import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../auth";
import { initStore, users } from "../store";
import Login from "./Login";

beforeEach(async () => { window.matchMedia = () => ({ matches: true }) as MediaQueryList; localStorage.clear(); await initStore(); });
const mount = () => render(<AuthProvider><MemoryRouter><Login /></MemoryRouter></AuthProvider>);
const set = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });

test("UC-18: registration asks for full name, username, location note and password only", () => {
  mount();
  fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
  const labels = [...document.querySelectorAll("form label")].map((l) => l.firstChild?.textContent);
  expect(labels).toEqual(["Full name", "Username", "Location note", "Password", "Confirm password"]);
});

test("UC-18 2a: a missing location note is highlighted and nothing is saved", () => {
  const before = users().length;
  mount();
  fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
  set("Full name", "Ana Reyes"); set("Username", "ana.reyes"); set("Password", "longenough1"); set("Confirm password", "longenough1");
  fireEvent.click(screen.getByRole("button", { name: "Request account" }));
  expect(screen.getByRole("alert").textContent).toMatch(/where you are based/);
  expect(users()).toHaveLength(before);
});

test("UC-18: a valid request is saved as a pending volunteer with its location note", async () => {
  mount();
  fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
  set("Full name", "Ana Reyes"); set("Username", "ana.reyes"); set("Location note", "Brgy. Tango, Glan"); set("Password", "longenough1"); set("Confirm password", "longenough1");
  fireEvent.click(screen.getByRole("button", { name: "Request account" }));
  expect(await screen.findByRole("heading", { name: "Request sent" })).toBeTruthy();
  expect(users().find((u) => u.username === "ana.reyes")).toMatchObject({ role: "volunteer", status: "pending", location: "Brgy. Tango, Glan" });
});

test("the tap-to-fill demo logins fill the form and sign in", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Analyst" }));
  expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("analyst1");
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(localStorage.getItem("cw_user")).toBe("analyst1"));
});

test("a rejected account cannot sign in", async () => {
  localStorage.setItem("cw_users", JSON.stringify(users().map((u) => (u.username === "maria.santos" ? { ...u, status: "rejected", rejectReason: "Duplicate" } : u))));
  mount();
  set("Username", "maria.santos"); set("Password", "demo-pass");
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(/not approved/);
  expect(localStorage.getItem("cw_user")).toBeNull();
});
