import { demoFrames, recount, type Frame } from "./draft";

test("one demo frame per tow segment, boxes match the segment counts, 5-10 s apart", () => {
  const f = demoFrames({ cots: 4, segments: [1, 0, 3] });
  expect(f.map((x) => x.boxes.length)).toEqual([1, 0, 3]);
  expect(f.map((x) => x.segment)).toEqual([0, 1, 2]);
  const gaps = f.slice(1).map((x, i) => x.t - f[i].t);
  expect(gaps.every((g) => g >= 5 && g <= 10)).toBe(true);
});

test("no segments (tier B/C): the count is spread over frames of up to 3 boxes", () => {
  const f = demoFrames({ cots: 7 });
  expect(f.map((x) => x.boxes.length)).toEqual([3, 3, 1]);
  expect(f.every((x) => x.segment === undefined)).toBe(true);
  expect(demoFrames({ cots: 0 })).toHaveLength(1);
});

test("boxes stay inside the frame", () => {
  for (const b of demoFrames({ cots: 9, segments: [9] })[0].boxes) {
    expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= 100 && b.y + b.h <= 100).toBe(true);
  }
});

test("recount gives segment counts and the survey total from the boxes", () => {
  const f: Frame[] = demoFrames({ cots: 4, segments: [1, 0, 3] });
  f[1].boxes.push({ x: 1, y: 1, w: 5, h: 5, by: "pamo1" });
  f[2].boxes.splice(0, 1);
  expect(recount(f)).toEqual({ cots: 4, segments: [1, 1, 2] });
  expect(recount(demoFrames({ cots: 7 }))).toEqual({ cots: 7, segments: undefined });
});
