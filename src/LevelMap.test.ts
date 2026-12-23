import { AREAS, SURVEYS } from "./data/seed";
import { areaStats } from "./logic/siteStats";
import { mapLevel } from "./LevelMap";
import { AIMS_2024 } from "./logic/levels";

test("map dots take the colour of the upper end of each site's range", () => {
  const stats = areaStats(AREAS, SURVEYS, AIMS_2024, new Date(2026, 11, 18));
  expect(stats.map(mapLevel)).toEqual(["severe", "severe", "established", "established", "established", "severe"]);
  // Dumas (default): every demo range stays below 15 per ha, so every dot takes the Non-outbreak colour.
  expect(areaStats(AREAS, SURVEYS, undefined, new Date(2026, 11, 18)).map(mapLevel)).toEqual(Array(6).fill("no"));
  expect(mapLevel(areaStats(AREAS, [])[0])).toBe("none_data");
});
