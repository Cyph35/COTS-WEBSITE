import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { initStore } from "../../store";
import Overview from "./Overview";

vi.mock("../../LevelMap", () => ({ default: () => <div data-testid="map" /> }));
beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = () => render(<MemoryRouter><Overview /></MemoryRouter>);
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("section")!);

test("areas are grouped by their estimated range, worst upper end first, with counts", () => {
  mount();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual([
    "Established Outbreak to Severe Outbreak1", "Potential Outbreak to Severe Outbreak1", "No Outbreak to Severe Outbreak1",
    "No Outbreak to Established Outbreak2", "No COTS Observed to Established Outbreak1",
  ]);
  expect(screen.queryByText(/Density Only/)).toBeNull();
});

test("Needs attention uses the upper end of the range and shows the full range in words", () => {
  mount();
  const c = card("Needs attention");
  expect(c.getAllByRole("listitem")).toHaveLength(6); // every demo range reaches Established or Severe
  expect(c.getAllByText("Established Outbreak to Severe Outbreak")).toHaveLength(1);
  expect(c.getByText("1.33 per tow")).toBeTruthy();
});

test("a site whose range stays below Established is not in Needs attention", () => {
  const big = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 5, areaM2: 250000, minutes: 60, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([big]));
  mount();
  expect(card("Needs attention").getByText("No area has a range reaching Established or Severe Outbreak.")).toBeTruthy();
  expect(card("Areas by estimated level range").getByText("No Outbreak")).toBeTruthy(); // both ends in one band: one level
});
