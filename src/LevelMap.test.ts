import { AREAS, SURVEYS } from "./data/seed";
import { areaStats } from "./logic/siteStats";
import { mapLevel } from "./LevelMap";
import { DUMAS_2020 } from "./logic/levels";

test("map dots take the colour of the upper end of each site's range", () => {
  // AIMS (2024a), the default: a1, a2 and a6 reach Severe, a3 Established, a4 stays No Outbreak, a5 reaches Potential.
  expect(areaStats(AREAS, SURVEYS, undefined, new Date(2026, 11, 18)).map(mapLevel)).toEqual(["severe", "severe", "established", "no", "potential", "severe"]);
  // Dumas: a1 reaches Confirmed outbreak, the others stay Non-outbreak.
  expect(areaStats(AREAS, SURVEYS, DUMAS_2020, new Date(2026, 11, 18)).map(mapLevel)).toEqual(["severe", "no", "no", "no", "no", "no"]);
  expect(mapLevel(areaStats(AREAS, [])[0])).toBe("none_data");
});
