import { centroid, parsePoints, validateArea, type AreaForm } from "./areas";

const sq: [number, number][] = [[5.9, 125.1], [5.9, 125.12], [5.92, 125.12], [5.92, 125.1]];
const good: AreaForm = { name: "North reef", municipality: "Glan", depthMin: 3, depthMax: 12, note: "", status: "open", polygon: sq, announcement: "", opens: "2026-12-01", closes: "2027-01-31" };

test("a complete area passes", () => {
  expect(validateArea(good, [])).toEqual({});
});

test("each bad field is caught", () => {
  const e = validateArea({ ...good, name: " ", municipality: "", depthMin: 10, depthMax: 5, status: "gone" as never, polygon: sq.slice(0, 2), opens: "2027-02-01", closes: "2027-01-01" }, []);
  expect(Object.keys(e).sort()).toEqual(["closes", "depth", "municipality", "name", "polygon", "status"]);
});

test("names are unique, ignoring case and the area being edited", () => {
  const others = [{ id: "a1", name: "North Reef" }];
  expect(validateArea(good, others).name).toMatch(/already/);
  expect(validateArea(good, others, "a1")).toEqual({});
});

test("outline points must be real coordinates", () => {
  expect(validateArea({ ...good, polygon: [[95, 125], [5.9, 125.1], [5.91, 125.11]] }, []).polygon).toBeTruthy();
});

test("centroid is the mean of the outline points", () => {
  expect(centroid(sq)).toEqual({ lat: 5.91, lng: 125.11 });
});

test("outline size and point shape are limited", () => {
  const many = Array.from({ length: 501 }, (_, i): [number, number] => [5.9 + i * 1e-5, 125.1]);
  expect(validateArea({ ...good, polygon: many }, []).polygon).toMatch(/500/);
  expect(validateArea({ ...good, polygon: [[5.9, 125.1, 3] as never, ...sq] }, []).polygon).toBeTruthy();
  expect(validateArea({ ...good, polygon: [sq[0], sq[0], sq[0]] }, []).polygon).toBeTruthy();
  expect(validateArea({ ...good, municipality: "x".repeat(61) }, []).municipality).toBeTruthy();
});

test("typed points: spaces or commas, negatives; blanks and words are refused", () => {
  expect(parsePoints("5.9, 125.1\n\n-5.9 125.2")).toEqual([[5.9, 125.1], [-5.9, 125.2]]);
  for (const t of [",125.1", ",", "5.9", "5.9, 125.1, 3", "a, b"]) expect(parsePoints(t)).toBeNull();
});
