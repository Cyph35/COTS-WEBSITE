import { AREAS, SURVEYS } from "./data/seed";
import { areaStats } from "./logic/siteStats";
import { mapLevel } from "./LevelMap";
import { AIMS_2024 } from "./logic/levels";

test("map dots take the colour of the upper end of each site's range", () => {
  const stats = areaStats(AREAS, SURVEYS, AIMS_2024, new Date(2026, 11, 18));
  expect(stats.map(mapLevel)).toEqual(["severe", "severe", "severe", "severe", "established", "severe"]);
  // Dumas (default): a1 and a3 reach Confirmed outbreak, a2 and a4 Potential outbreak, a5 and a6 stay Non-outbreak.
  expect(areaStats(AREAS, SURVEYS, undefined, new Date(2026, 11, 18)).map(mapLevel)).toEqual(["severe", "potential", "severe", "potential", "no", "no"]);
  expect(mapLevel(areaStats(AREAS, [])[0])).toBe("none_data");
});
