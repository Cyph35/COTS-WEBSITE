import { AREAS, SURVEYS } from "./data/seed";
import { areaStats } from "./logic/siteStats";
import { mapLevel } from "./LevelMap";

test("map dots take the colour of the upper end of each site's range", () => {
  const stats = areaStats(AREAS, SURVEYS, undefined, new Date(2026, 11, 18));
  expect(stats.map(mapLevel)).toEqual(["severe", "severe", "established", "established", "established", "severe"]);
  expect(mapLevel(areaStats(AREAS, [])[0])).toBe("none_data");
});
