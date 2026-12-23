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

test("Dumas (default): levels, legend and Needs attention come from the set; demo ranges stay below 15 per ha", () => {
  mount();
  expect(screen.getByText(/threshold set Dumas et al\. \(2020\), in COTS per ha/)).toBeTruthy();
  expect(screen.queryByText(/AIMS-referenced/)).toBeNull();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual(["Non-outbreak5", "No COTS Observed to Non-outbreak1"]);
  for (const l of ["Confirmed outbreak", "Potential outbreak", "Non-outbreak", "No COTS Observed", "No level yet"]) expect(card("Survey areas").getByText(l)).toBeTruthy();
  expect(card("Survey areas").queryByText("Severe Outbreak")).toBeNull();
  expect(card("Needs attention").getByText("No area has a range reaching Potential outbreak or Confirmed outbreak.")).toBeTruthy();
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
    "Established Outbreak to Severe Outbreak1", "Potential Outbreak to Severe Outbreak1", "No Outbreak to Severe Outbreak1",
    "No Outbreak to Established Outbreak2", "No COTS Observed to Established Outbreak1",
  ]);
  expect(screen.queryByText(/Density Only/)).toBeNull();
});

test("AIMS: Needs attention uses the upper end of the range and shows the full range in words", () => {
  aims(); mount();
  const c = card("Needs attention");
  expect(c.getAllByRole("listitem")).toHaveLength(6); // every demo range reaches Established or Severe
  expect(c.getAllByText("Established Outbreak to Severe Outbreak")).toHaveLength(1);
  expect(c.getByText("1.33 per tow")).toBeTruthy();
});

test("AIMS: a site whose range stays below Established is not in Needs attention", () => {
  aims();
  const big = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 5, areaM2: 250000, minutes: 60, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([big]));
  mount();
  expect(card("Needs attention").getByText("No area has a range reaching Established Outbreak or Severe Outbreak.")).toBeTruthy();
  expect(card("Areas by estimated level range").getByText("No Outbreak")).toBeTruthy(); // both ends in one band: one level
});
