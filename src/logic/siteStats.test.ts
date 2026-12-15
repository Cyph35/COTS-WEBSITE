import { AREAS, SURVEYS } from "../data/seed";
import { areaStats } from "./siteStats";

const by = (id: string) => areaStats(AREAS, SURVEYS).find((r) => r.area.id === id)!;
test("level comes from the newest Official tier A survey", () => {
  expect(by("a1").level).toBe("confirmed");
  expect(by("a2").level).toBe("potential");
  expect(by("a4").official?.id).toBe("sv07"); // pending survey sv08 is ignored
});
test("tier B and C never give a level or rank", () => {
  const only = areaStats(AREAS, SURVEYS.filter((s) => s.tier !== "A"));
  expect(only.every((r) => r.level === undefined && r.rank === null)).toBe(true);
  expect(by("a2").estimate?.tier).toBe("B");
  expect(by("a3").countsOnly?.tier).toBe("C");
});
test("small area is not ranked; 5 ranked sites give a rank", () => {
  expect(by("a6").level).toBe("too_small");
  expect(by("a6").rank).toBeNull();
  expect(by("a1").rank).toBe(80); // 5 ranked areas, highest density beats 4
});
