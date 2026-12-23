import { fireEvent, render, screen, within } from "@testing-library/react";
import { AuthProvider } from "../../auth";
import { initStore, setStatus, users } from "../../store";
import Accounts from "./Accounts";

beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "admin1"); });
const mount = () => render(<AuthProvider><Accounts /></AuthProvider>);
const row = (name: string) => within(screen.getByText(name).closest("tr")!);

test("approving a pending volunteer makes the account active and announces it", () => {
  mount();
  fireEvent.click(row("Maria Santos (demo)").getByRole("button", { name: "Approve Maria Santos (demo)" }));
  expect(users().find((u) => u.username === "maria.santos")!.status).toBe("approved");
  expect(row("Maria Santos (demo)").getByText("Active")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toMatch(/Maria Santos \(demo\) is now active/);
});

test("rejecting a pending volunteer", () => {
  mount();
  fireEvent.click(row("Maria Santos (demo)").getByRole("button", { name: /^Reject/ }));
  expect(row("Maria Santos (demo)").getByText("Not approved")).toBeTruthy();
});

test("your own account has no action; others can be deactivated and reactivated", () => {
  mount();
  expect(row("Administrator (demo)").queryByRole("button")).toBeNull();
  fireEvent.click(row("Analyst (demo)").getByRole("button", { name: /^Deactivate/ }));
  expect(row("Analyst (demo)").getByText("Deactivated")).toBeTruthy();
  fireEvent.click(row("Analyst (demo)").getByRole("button", { name: /^Reactivate/ }));
  expect(row("Analyst (demo)").getByText("Active")).toBeTruthy();
});

test("a stale button shows an error instead of failing silently", () => {
  mount();
  setStatus(users().find((u) => u.username === "pamo1")!.id, "deactivated"); // changed in another tab
  fireEvent.click(row("PAMO Officer (demo)").getByRole("button", { name: /^Deactivate/ }));
  expect(screen.getByRole("alert").textContent).toMatch(/changed elsewhere/);
  expect(row("PAMO Officer (demo)").getByText("Deactivated")).toBeTruthy();
});

test("admin adds a staff account and sees the temporary password once", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add staff account" }));
  const set = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
  set("Full name", "Juan Cruz"); set("Email", "juan@example.org"); set("Organization", "PAMO"); set("Municipality", "Alabel"); set("Username", "juan.cruz"); set("Role", "analyst");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  const pw = (await screen.findByTestId("temp-password")).textContent!;
  expect(pw).toMatch(/^[A-Za-z0-9]{12}$/);
  expect(row("Juan Cruz").getByText("SBPS analyst")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByTestId("temp-password")).toBeNull();
});

test("staff form shows errors and creates nothing when empty", () => {
  const before = users().length;
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add staff account" }));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getAllByRole("alert").length).toBeGreaterThan(3);
  expect(users()).toHaveLength(before);
});

test("reset password asks first, then shows the new temporary password once", async () => {
  mount();
  const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(row("PAMO Officer (demo)").getByRole("button", { name: "Reset password for PAMO Officer (demo)" }));
  expect(screen.queryByTestId("temp-password")).toBeNull();
  fireEvent.click(row("PAMO Officer (demo)").getByRole("button", { name: "Reset password for PAMO Officer (demo)" }));
  expect((await screen.findByTestId("temp-password")).textContent).toMatch(/^[A-Za-z0-9]{12}$/);
  expect(screen.getByText("Password for pamo1 reset")).toBeTruthy();
  expect(users().find((u) => u.username === "pamo1")!.mustChange).toBe(true);
  ask.mockRestore();
});
