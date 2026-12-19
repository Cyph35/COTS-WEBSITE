import { fireEvent, render, screen, within } from "@testing-library/react";
import { AuthProvider } from "../../auth";
import { areas, auditLog, initStore } from "../../store";
import Areas from "./Areas";

vi.mock("../../AreaPicker", () => ({
  default: ({ points, onChange }: { points: [number, number][]; onChange: (p: [number, number][]) => void }) =>
    <button type="button" onClick={() => onChange([[5.9, 125.1], [5.9, 125.12], [5.92, 125.12]])}>mock outline ({points.length} points)</button>,
}));
beforeEach(async () => { localStorage.clear(); await initStore(); localStorage.setItem("cw_user", "admin1"); });
const mount = () => render(<AuthProvider><Areas /></AuthProvider>);

test("lists the areas with their status", () => {
  mount();
  const row = within(screen.getByText("Site A (demo)").closest("tr")!);
  expect(row.getByText("Open")).toBeTruthy();
});

test("adds an area: errors first, then saved with its outline and logged", () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Add area" }));
  fireEvent.click(screen.getByRole("button", { name: "Save area" }));
  expect(screen.getByText(/at least 3 points/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "North reef" } });
  fireEvent.change(screen.getByLabelText(/^Site or municipality/), { target: { value: "Glan" } });
  fireEvent.change(screen.getByLabelText(/^Shallowest/), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText(/^Deepest/), { target: { value: "12" } });
  fireEvent.change(screen.getByLabelText(/^Status/), { target: { value: "open" } });
  fireEvent.click(screen.getByRole("button", { name: /mock outline/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save area" }));
  expect(areas().find((a) => a.name === "North reef")).toMatchObject({ status: "open", municipality: "Glan" });
  expect(screen.getByText("North reef")).toBeTruthy();
  expect(auditLog()[0].action).toBe("Area created");
});

test("edits an existing area's status", () => {
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Edit Site A (demo)" }));
  fireEvent.change(screen.getByLabelText(/^Status/), { target: { value: "closed" } });
  fireEvent.click(screen.getByRole("button", { name: /mock outline/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save area" }));
  expect(areas().find((a) => a.id === "a1")!.status).toBe("closed");
});
