import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { initStore } from "../../store";
import { AIMS_2024 } from "../../logic/levels";
import Overview from "./Overview";

vi.mock("../../LevelMap", () => ({ default: () => <div data-testid="map" /> }));
beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = () => render(<MemoryRouter><Overview /></MemoryRouter>);
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("section")!);
const aims = () => localStorage.setItem("cw_settings", JSON.stringify(AIMS_2024));

test("Dumas (default): levels, legend and Needs attention come from the set; demo ranges are spread over every level", () => {
  mount();
  expect(screen.getByText(/threshold set Dumas et al\. \(2020\), in COTS per ha/)).toBeTruthy();
  expect(screen.queryByText(/AIMS-referenced/)).toBeNull();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual([
    "Confirmed outbreak1", "Potential outbreak to Confirmed outbreak1", "Potential outbreak1", // a1, a3, a2
    "Non-outbreak to Potential outbreak1", "Non-outbreak1", "No COTS Observed to Non-outbreak1", // a4, a6, a5
  ]);
  for (const l of ["Confirmed outbreak", "Potential outbreak", "Non-outbreak", "No COTS Observed", "No level yet"]) expect(card("Survey areas").getByText(l)).toBeTruthy();
  expect(card("Survey areas").queryByText("Severe Outbreak")).toBeNull();
  const c = card("Needs attention"); // upper end Potential or Confirmed: a1, a3, a2, a4, highest density first
  expect(c.getAllByRole("listitem").map((li) => li.querySelector("span")?.textContent)).toEqual(["Site A (demo)", "Site C (demo)", "Site B (demo)", "Site D (demo)"]);
  expect(c.getByText("122 per ha")).toBeTruthy();
  expect(c.getByText("Non-outbreak to Potential outbreak")).toBeTruthy(); // a4: 12.0 per ha, 8.13 to 17.2
});

test("Dumas: a range whose upper end reaches Potential outbreak needs attention, shown per ha", () => {
  const small = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 2, areaM2: 1000, minutes: 10, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([small]));
  mount();
  const c = card("Needs attention");
  expect(c.getByText("Non-outbreak to Potential outbreak")).toBeTruthy(); // 20 per ha, 2.42 to 72.2
  expect(c.getByText("20.0 per ha")).toBeTruthy();
});

test("AIMS: areas are grouped by their estimated range, worst upper end first, with counts", () => {
  aims(); mount();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual([
    "Severe Outbreak4", "No Outbreak to Severe Outbreak1", "No COTS Observed to Established Outbreak1",
  ]);
  expect(screen.queryByText(/Density Only/)).toBeNull();
});

test("AIMS: Needs attention uses the upper end of the range and shows the full range in words", () => {
  aims(); mount();
  const c = card("Needs attention");
  expect(c.getAllByRole("listitem")).toHaveLength(6); // every demo range reaches Established or Severe
  expect(c.getAllByText("Severe Outbreak")).toHaveLength(4); // a1 to a4: lower end above 1 per tow
  expect(c.getByText("24.5 per tow")).toBeTruthy();
});

test("AIMS: a site whose range stays below Established is not in Needs attention", () => {
  aims();
  const big = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 5, areaM2: 250000, minutes: 60, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([big]));
  mount();
  expect(card("Needs attention").getByText("No area has a range reaching Established Outbreak or Severe Outbreak.")).toBeTruthy();
  expect(card("Areas by estimated level range").getByText("No Outbreak")).toBeTruthy(); // both ends in one band: one level
});
