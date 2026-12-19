import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SURVEYS } from "../data/seed";
import { AIMS_2024 } from "../logic/levels";
import { initStore } from "../store";
import SiteLevels from "./SiteLevels";

beforeEach(async () => { localStorage.clear(); await initStore(); });
const mount = () => render(<MemoryRouter><SiteLevels /></MemoryRouter>);
const row = (name: string) => within(screen.getByRole("link", { name }).closest("tr")!);
const fact = (term: string) => screen.getByText(term).nextElementSibling!.textContent;

test("every site shows its level in words, density, area and rank position, highest density first", () => {
  mount();
  expect(screen.getAllByRole("link").map((l) => l.textContent)[0]).toBe("Site A (demo)");
  const a = row("Site A (demo)");
  expect(a.getByText("Severe Outbreak")).toBeTruthy();
  expect(a.getByText("0.066")).toBeTruthy(); // 19 COTS in 28,600 m²
  expect(a.getByText("28,600 m²")).toBeTruthy();
  expect(a.getByText("1 of 6 sites (percentile 92)")).toBeTruthy();
  expect(row("Site F (demo)").getByText("Density Only (Surveyed Area Below Minimum)")).toBeTruthy();
});

test("states the threshold set, period, sites ranked and ranked sites with no COTS", () => {
  mount();
  expect(fact("Threshold set")).toBe(AIMS_2024.name);
  expect(fact("Comparison period")).toBe("All Official surveys up to today");
  expect(fact("Sites ranked")).toBe("6 of 6");
  expect(fact("Ranked sites with no COTS")).toBe("1");
  expect(screen.getByText(/not corrected for detectability/i)).toBeTruthy();
});

test("too few sites: no rank is shown, levels still are", () => {
  localStorage.setItem("cw_surveys", JSON.stringify(SURVEYS.filter((s) => s.areaId === "a1" || s.areaId === "a2")));
  mount();
  const a = row("Site A (demo)");
  expect(a.getByText("Severe Outbreak")).toBeTruthy();
  expect(a.getByText("Rank Not Available (Insufficient Sites for Relative Ranking)")).toBeTruthy();
  expect(screen.queryByText(/of 2 sites/)).toBeNull();
  expect(fact("Sites ranked")).toBe("0 of 6 (2 have Official surveys, 5 needed)");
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
