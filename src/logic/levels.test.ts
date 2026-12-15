import { levelOf, percentileRank } from "./levels";
test("level boundaries", () => {
  expect(levelOf(0, 2500)).toBe("none");
  expect(levelOf(0.14, 2500)).toBe("non");
  expect(levelOf(0.15, 2500)).toBe("potential");
  expect(levelOf(1.0, 2500)).toBe("potential");
  expect(levelOf(1.01, 2500)).toBe("confirmed");
});
test("area under 2000 m2 gets no level", () => expect(levelOf(5, 1999)).toBe("too_small"));
test("rank needs 5 sites", () => {
  expect(percentileRank(1, [0, 1, 2, 3])).toBeNull();
  expect(percentileRank(2, [0, 1, 2, 3, 4])).toBe(40);
});
