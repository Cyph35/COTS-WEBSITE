import { fireEvent, render, screen } from "@testing-library/react";
import { initStore, saveSettings, setStatus, users } from "../../store";
import { AIMS_2024, withLimits } from "../../logic/levels";
import AuditLog from "./AuditLog";

beforeEach(async () => {
  localStorage.clear(); await initStore();
  localStorage.setItem("cw_user", "admin1"); setStatus(users().find((u) => u.username === "maria.santos")!.id, "approved");
  localStorage.setItem("cw_user", "analyst1"); saveSettings(withLimits({ ...AIMS_2024, name: "SBPS 2027" }, [0.11, 0.22, 1]));
});

test("shows every entry newest first and filters by action", () => {
  render(<AuditLog />);
  const rows = () => screen.getAllByRole("row").slice(1).map((r) => r.textContent);
  expect(rows()).toHaveLength(2);
  expect(rows()[0]).toMatch(/analyst1.*Settings saved.*SBPS 2027/);
  fireEvent.change(screen.getByLabelText("Action"), { target: { value: "Account approved" } });
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toMatch(/admin1.*Account approved.*maria.santos/);
});

test("empty log says so", () => {
  localStorage.removeItem("cw_audit");
  render(<AuditLog />);
  expect(screen.getByText("No entries yet.")).toBeTruthy();
});
