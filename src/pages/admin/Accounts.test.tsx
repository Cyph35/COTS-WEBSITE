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

test("UC-19: rejecting asks for a reason, refuses a blank one, and shows the reason in the list", () => {
  mount();
  const ask = vi.spyOn(window, "prompt").mockReturnValueOnce(null).mockReturnValueOnce("  ").mockReturnValueOnce("Outside Sarangani Bay");
  const reject = () => fireEvent.click(row("Maria Santos (demo)").getByRole("button", { name: /^Reject/ }));
  reject(); // cancelled
  expect(users().find((u) => u.username === "maria.santos")!.status).toBe("pending");
  reject(); // blank
  expect(screen.getByRole("alert").textContent).toMatch(/Enter a reason/);
  expect(users().find((u) => u.username === "maria.santos")!.status).toBe("pending");
  reject();
  expect(row("Maria Santos (demo)").getByText("Not approved")).toBeTruthy();
  expect(row("Maria Santos (demo)").getByText("Reason: Outside Sarangani Bay")).toBeTruthy();
  ask.mockRestore();
});

test("the list shows the location note, not email or organisation", () => {
  mount();
  expect(screen.getByRole("columnheader", { name: "Location note" })).toBeTruthy();
  expect(screen.queryByRole("columnheader", { name: /Organi[sz]ation|Email/ })).toBeNull();
  expect(row("Maria Santos (demo)").getByText("Glan")).toBeTruthy();
});

test("UC-15: admin edits the full name and promotes PAMO personnel to SBPS analyst", () => {
  mount();
  fireEvent.click(row("PAMO Officer (demo)").getByRole("button", { name: "Edit PAMO Officer (demo)" }));
  expect((screen.getByLabelText("Username") as HTMLInputElement).readOnly).toBe(true);
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Pedro Cruz" } });
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "analyst" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(row("Pedro Cruz").getByText("SBPS analyst")).toBeTruthy();
  expect(users().find((u) => u.username === "pamo1")).toMatchObject({ name: "Pedro Cruz", role: "analyst" });
});

test("UC-15: on your own account the role cannot be changed and a blank name is refused", () => {
  mount();
  fireEvent.click(row("Administrator (demo)").getByRole("button", { name: "Edit Administrator (demo)" }));
  expect((screen.getByLabelText(/^Role/) as HTMLSelectElement).disabled).toBe(true);
  expect(screen.getByText("You cannot change your own role.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: " " } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByRole("alert").textContent).toMatch(/full name/);
  expect(users().find((u) => u.username === "admin1")!.name).toBe("Administrator (demo)");
});

test("your own account can only be edited; others can be deactivated and reactivated", () => {
  mount();
  expect(row("Administrator (demo)").getAllByRole("button").map((b) => b.textContent)).toEqual(["Edit"]);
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

test("admin adds an account with full name, username and role, and sees the temporary password once", async () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add account" }));
  expect(screen.queryByLabelText(/Email|Organi[sz]ation/)).toBeNull();
  expect(within(screen.getByLabelText("Role")).getAllByRole("option").map((o) => o.textContent)).toEqual(["PAMO personnel", "SBPS analyst", "Volunteer", "Administrator"]);
  const set = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
  set("Full name", "Juan Cruz"); set("Username", "juan.cruz"); set("Role", "analyst");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  const pw = (await screen.findByTestId("temp-password")).textContent!;
  expect(pw).toMatch(/^[A-Za-z0-9]{12}$/);
  expect(row("Juan Cruz").getByText("SBPS analyst")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByTestId("temp-password")).toBeNull();
});

test("add-account form shows errors and creates nothing when empty", () => {
  const before = users().length;
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add account" }));
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(screen.getAllByRole("alert")).toHaveLength(2);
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
