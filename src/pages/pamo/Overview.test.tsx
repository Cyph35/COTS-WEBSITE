import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { initStore } from "../../store";
import { AIMS_2024, DUMAS_2020 } from "../../logic/levels";
import Overview from "./Overview";

vi.mock("../../LevelMap", () => ({ default: () => <div data-testid="map" /> }));
beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = () => render(<MemoryRouter><Overview /></MemoryRouter>);
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("section")!);
const aims = () => localStorage.setItem("cw_settings", JSON.stringify(AIMS_2024));

test("AIMS (2024a) (default): levels, legend and Needs attention come from the set; demo ranges are spread over the levels", () => {
  mount();
  expect(screen.getByText(/threshold set “AIMS \(2024a\): system default threshold set”, in COTS per tow/)).toBeTruthy();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual([ // worst upper end first, then worst lower end
    "Severe Outbreak1", "Established Outbreak to Severe Outbreak1", "No Outbreak to Severe Outbreak1", // a1, a2, a6
    "No Outbreak to Established Outbreak1", "No COTS Observed to Potential Outbreak1", "No Outbreak1", // a3, a5, a4
  ]);
  for (const l of ["Severe Outbreak", "Established Outbreak", "Potential Outbreak", "No Outbreak", "No COTS Observed", "No level yet"]) expect(card("Survey areas").getByText(l)).toBeTruthy();
  const c = card("Needs attention"); // upper end Established or Severe, highest density first; a4 and a5 are not listed
  expect(c.getAllByRole("listitem").map((li) => li.querySelector("span")?.textContent)).toEqual(["Site A (demo)", "Site B (demo)", "Site F (demo)", "Site C (demo)"]);
  expect(c.getByText("24.5 per tow")).toBeTruthy();
  expect(c.getByText("Established Outbreak to Severe Outbreak")).toBeTruthy(); // a2: 0.80 per tow, 0.41 to 1.40
});

test("Dumas et al. (2020), when selected: its own levels and legend, per ha", () => {
  localStorage.setItem("cw_settings", JSON.stringify(DUMAS_2020));
  mount();
  expect(screen.getByText(/threshold set “Dumas et al\. \(2020\)”, in COTS per ha/)).toBeTruthy();
  const items = card("Areas by estimated level range").getAllByRole("listitem").map((li) => li.textContent?.trim());
  expect(items).toEqual(["Confirmed outbreak1", "Non-outbreak4", "No COTS Observed to Non-outbreak1"]);
  for (const l of ["Confirmed outbreak", "Potential outbreak", "Non-outbreak"]) expect(card("Survey areas").getByText(l)).toBeTruthy();
  expect(card("Survey areas").queryByText("Severe Outbreak")).toBeNull();
  expect(card("Needs attention").getAllByRole("listitem")).toHaveLength(1); // a1, 122 per ha
  expect(card("Needs attention").getByText("122 per ha")).toBeTruthy();
});

test("Dumas: a range whose upper end reaches Potential outbreak needs attention, shown per ha", () => {
  localStorage.setItem("cw_settings", JSON.stringify(DUMAS_2020));
  const small = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 2, areaM2: 1000, minutes: 10, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([small]));
  mount();
  const c = card("Needs attention");
  expect(c.getByText("Non-outbreak to Potential outbreak")).toBeTruthy(); // 20 per ha, 2.42 to 72.2
  expect(c.getByText("20.0 per ha")).toBeTruthy();
});

test("AIMS: a site whose range stays below Established is not in Needs attention", () => {
  aims();
  const big = { id: "t1", areaId: "a1", date: "2026-11-01", tier: "A", status: "Approved", cots: 5, areaM2: 250000, minutes: 60, source: "sbps", reporter: "x" };
  localStorage.setItem("cw_surveys", JSON.stringify([big]));
  mount();
  expect(card("Needs attention").getByText("No area has a range reaching Established Outbreak or Severe Outbreak.")).toBeTruthy();
  expect(card("Areas by estimated level range").getByText("No Outbreak")).toBeTruthy(); // both ends in one band: one level
});
