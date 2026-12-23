import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SURVEYS } from "../data/seed";
import { AIMS_2024, DUMAS_2020 } from "../logic/levels";
import { initStore } from "../store";
import SiteLevels from "./SiteLevels";

beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = () => render(<MemoryRouter><SiteLevels /></MemoryRouter>);
const row = (name: string) => within(screen.getByRole("link", { name }).closest("tr")!);
const fact = (term: string) => screen.getByText(term).nextElementSibling!.textContent;

test("Dumas (default): level range in words and density per ha with its interval; no per tow column", () => {
  mount();
  const a = row("Site A (demo)");
  expect(a.getByText("Non-outbreak")).toBeTruthy();
  expect(a.getByText("6.6 (4.00 to 10.4)")).toBeTruthy();
  expect(a.queryByText("1.33 (0.80 to 2.07)")).toBeNull();
  expect(screen.queryByRole("columnheader", { name: "COTS per tow (95%)" })).toBeNull();
  expect(row("Site E (demo)").getByText("No COTS Observed to Non-outbreak")).toBeTruthy();
  expect(row("Site E (demo)").getAllByRole("cell")).toHaveLength(8);
});

test("AIMS: every site shows its level range in words, density with its interval, area and rank position, highest density first", () => {
  localStorage.setItem("cw_settings", JSON.stringify(AIMS_2024));
  mount();
  expect(screen.getAllByRole("link").map((l) => l.textContent)[0]).toBe("Site A (demo)");
  const a = row("Site A (demo)");
  expect(a.getByText("Established Outbreak to Severe Outbreak")).toBeTruthy();
  expect(a.getByText("6.6 (4.00 to 10.4)")).toBeTruthy(); // COTS per ha, 95% interval of the count
  expect(a.getByText("1.33 (0.80 to 2.07)")).toBeTruthy(); // COTS per tow and its 95% range
  expect(a.getByText("0.066")).toBeTruthy(); // 19 COTS in 28,600 m²
  expect(a.getByText("28,600 m²")).toBeTruthy();
  expect(a.getByText("1 of 6 sites (percentile 92)")).toBeTruthy();
  expect(row("Site F (demo)").getByText("No Outbreak to Severe Outbreak")).toBeTruthy(); // 6,500 m²: no minimum area, a wide range
  expect(screen.queryByText(/Density Only/)).toBeNull();
});

test("states the threshold set, period, sites ranked and ranked sites with no COTS", () => {
  mount();
  expect(fact("Threshold set")).toBe(DUMAS_2020.name);
  expect(fact("Level unit")).toBe("COTS per ha");
  expect(screen.queryByText(/AIMS-referenced/)).toBeNull();
  expect(fact("Comparison period")).toBe("All approved surveys up to today");
  expect(fact("Sites ranked")).toBe("6 of 6");
  expect(fact("Ranked sites with no COTS")).toBe("1");
  expect(screen.getByText(/not corrected for detectability/i)).toBeTruthy();
});

test("too few sites: no rank is shown, levels still are", () => {
  localStorage.setItem("cw_surveys", JSON.stringify(SURVEYS.filter((s) => s.areaId === "a1" || s.areaId === "a2")));
  mount();
  const a = row("Site A (demo)");
  expect(a.getByText("Non-outbreak")).toBeTruthy();
  expect(a.getByText("Rank Not Available (Insufficient Sites for Relative Ranking)")).toBeTruthy();
  expect(screen.queryByText(/of 2 sites/)).toBeNull();
  expect(fact("Sites ranked")).toBe("0 of 6 (2 have approved surveys, 5 needed)");
});

test("marks a site whose Official survey was filmed in turbid water", () => {
  const details = { secchiM: 4, visibilityM: 5.9, depthMin: 3, depthMax: 9, plannedSections: 5, crew: ["A"], sourceKind: "sbps", positionSource: "gpx", videos: [] };
  localStorage.setItem("cw_surveys", JSON.stringify(SURVEYS.map((s) => (s.id === "sv01" ? { ...s, details } : s.id === "sv03" ? { ...s, details: { ...details, visibilityM: 6 } } : s))));
  mount();
  expect(row("Site A (demo)").getByText(/turbid/i)).toBeTruthy();
  expect(row("Site B (demo)").queryByText(/turbid|clarity/i)).toBeNull(); // 6 m is clear
  expect(row("Site C (demo)").getByText("Water clarity not verified")).toBeTruthy(); // no visibility on record
});

test("works with no areas", () => {
  localStorage.setItem("cw_areas", "[]");
  mount();
  expect(screen.getByText("No survey areas yet.")).toBeTruthy();
});

test("sites with the same density share a place and say so", () => {
  const official = (areaId: string, cots: number, areaM2: number) => ({ ...SURVEYS[0], id: `t-${areaId}`, areaId, cots, areaM2, segments: [cots] });
  localStorage.setItem("cw_surveys", JSON.stringify([official("a1", 3, 30000), official("a2", 1, 10000), official("a3", 7, 70000), official("a4", 0, 10000), official("a5", 0, 20000)]));
  mount();
  for (const n of ["A", "B", "C"]) expect(row(`Site ${n} (demo)`).getByText("Tied 1 of 5 sites (percentile 70)")).toBeTruthy();
  expect(row("Site E (demo)").getByText("Tied 4 of 5 sites (percentile 20)")).toBeTruthy();
});
