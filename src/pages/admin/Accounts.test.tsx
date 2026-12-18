import { fireEvent, render, screen, within } from "@testing-library/react";
import { initStore, users } from "../../store";
import Accounts from "./Accounts";

beforeEach(async () => { localStorage.clear(); await initStore(); });
const row = (name: string) => within(screen.getByText(name).closest("tr")!);

test("approving a pending volunteer makes the account active", () => {
  render(<Accounts />);
  fireEvent.click(row("Maria Santos (demo)").getByRole("button", { name: "Approve" }));
  expect(users().find((u) => u.username === "maria.santos")!.status).toBe("approved");
  expect(row("Maria Santos (demo)").getByText("Active")).toBeTruthy();
});

test("last admin shows no Deactivate button; others can be deactivated and reactivated", () => {
  render(<Accounts />);
  expect(row("Administrator (demo)").queryByRole("button")).toBeNull();
  expect(row("Administrator (demo)").getByText(/cannot be deactivated/)).toBeTruthy();
  fireEvent.click(row("Analyst (demo)").getByRole("button", { name: "Deactivate" }));
  expect(row("Analyst (demo)").getByText("Deactivated")).toBeTruthy();
  fireEvent.click(row("Analyst (demo)").getByRole("button", { name: "Reactivate" }));
  expect(row("Analyst (demo)").getByText("Active")).toBeTruthy();
});
