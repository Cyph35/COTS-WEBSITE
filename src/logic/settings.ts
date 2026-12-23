// The SETTINGS row (manuscript 4.3 data dictionary, UC-14, FR-15, Table 31): the active threshold set plus the processing values.
// The browser only stores and shows the processing values; the worker and Draft read them.
import { loadSet, type ThresholdSet } from "./levels";

export interface Processing {
  draftIntervalS: number; // draft_sample_interval_s: seconds between Draft sample frames, 5 to 10 (3.5.2)
  sampleFps: number; // process_sample_fps: frames per second of the processing pass, benchmarked at 1 to 6 (3.4.3)
  boundaryFlagM: number; // boundary_flag_m: a track first seen this close to a section border is flagged (3.5.2)
}
export type Settings = ThresholdSet & Processing;
// The manuscript gives no default for the boundary flag distance; 10 m is the team's placeholder until the benchmark.
export const PROCESSING: Processing = { draftIntervalS: 8, sampleFps: 3, boundaryFlagM: 10 };

export function validateProcessing(p: Processing): Partial<Record<keyof Processing, string>> {
  const e: Partial<Record<keyof Processing, string>> = {};
  if (!Number.isInteger(p.draftIntervalS) || p.draftIntervalS < 5 || p.draftIntervalS > 10) e.draftIntervalS = "Must be a whole number of seconds, 5 to 10.";
  if (!Number.isFinite(p.sampleFps) || p.sampleFps < 1 || p.sampleFps > 6) e.sampleFps = "Must be 1 to 6 frames per second.";
  if (!Number.isFinite(p.boundaryFlagM) || p.boundaryFlagM <= 0) e.boundaryFlagM = "Must be a positive distance in metres.";
  return e;
}

/** Saved settings read back. Settings saved before the processing values existed, or with an unreadable one, get its default. */
export function loadSettings(raw: unknown): Settings {
  const r = (raw ?? {}) as Partial<Processing>;
  const bad = validateProcessing({ ...PROCESSING, ...r });
  const p = Object.fromEntries((Object.keys(PROCESSING) as (keyof Processing)[]).map((k) => [k, bad[k] ? PROCESSING[k] : r[k] ?? PROCESSING[k]])) as unknown as Processing;
  return { ...loadSet(raw), ...p };
}
