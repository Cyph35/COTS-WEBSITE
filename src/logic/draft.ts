// Draft mode: sampled frames with detection boxes. Counts change only by adding or removing boxes.
// Box coordinates are percent of the frame (0-100). `by` is set on boxes a person drew.
export interface Box { x: number; y: number; w: number; h: number; by?: string }
export interface Frame { t: number; segment?: number; photo: string; boxes: Box[] }

const PHOTOS = ["cots-1.jpg", "cots-3.jpg", "cots-4.jpg", "cots-5.jpg", "cots-6.jpg"];
const GAP_S = 8; // manuscript: one Draft frame every 5 to 10 seconds
const place = (k: number): Box => ({ x: 8 + (k % 3) * 30, y: 10 + (Math.floor(k / 3) % 3) * 28, w: 18, h: 18 });

// shortcut: demo frames are CC BY photos with made-up model boxes, one frame per tow segment showing all its starfish,
// so a segment's count equals its frame's boxes. Upgrade when the processing worker serves real sampled frames and tracks.
export function demoFrames(s: { cots: number; segments?: number[] }): Frame[] {
  const counts = s.segments ?? Array.from({ length: Math.max(1, Math.ceil(s.cots / 3)) }, (_, i) => Math.min(3, s.cots - i * 3));
  return counts.map((n, i) => ({
    t: i * GAP_S, ...(s.segments ? { segment: i } : {}), photo: PHOTOS[i % PHOTOS.length],
    boxes: Array.from({ length: Math.max(0, n) }, (_, k) => place(k)),
  }));
}

// shortcut: recount = boxes per frame, valid only for the demo frames above; Section 4.2 of the paper will define the real track-based rule.
export function recount(frames: Frame[]): { cots: number; segments?: number[] } {
  const cots = frames.reduce((n, f) => n + f.boxes.length, 0);
  if (frames.every((f) => f.segment === undefined)) return { cots, segments: undefined };
  const segments = Array<number>(Math.max(...frames.map((f) => (f.segment ?? -1) + 1))).fill(0);
  for (const f of frames) if (f.segment !== undefined) segments[f.segment] += f.boxes.length;
  return { cots, segments };
}

export const validBox = (b: Box) => [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.x >= 0 && b.y >= 0 && b.w >= 1 && b.h >= 1 && b.x + b.w <= 100 && b.y + b.h <= 100;
