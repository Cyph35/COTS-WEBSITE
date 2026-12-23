import type { HeightPreset } from "../data/seed";
import { isDay } from "./areas";

// Height preset form (manuscript UC-17, HEIGHT_PRESET): the swath comes from filming a tape measure on the seabed at that height.
export type PresetForm = Omit<HeightPreset, "id">;
export type PresetErrors = Partial<Record<keyof PresetForm, string>>;

export const localToday = () => new Date().toLocaleDateString("en-CA");

// The upper limits only catch typing mistakes such as centimetres; they are not from the manuscript.
export function validatePreset(f: PresetForm, others: Pick<HeightPreset, "id" | "name">[], today: string, editing?: string): PresetErrors {
  const e: PresetErrors = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 60) e.name = "Use 2 to 60 characters.";
  else if (others.some((p) => p.id !== editing && p.name.trim().toLowerCase() === name.toLowerCase())) e.name = "Another preset already has this name.";
  if (!(f.heightM > 0 && f.heightM <= 20)) e.heightM = "Enter the camera height in metres, above 0 and at most 20.";
  if (!(f.swathM >= 0.1 && f.swathM <= 30)) e.swathM = "Enter the swath width in metres (0.1 to 30).";
  if (!(f.swathRangeM >= 0 && !(f.swathRangeM >= f.swathM))) e.swathRangeM = "Enter largest minus smallest measurement in metres, less than the swath width.";
  if (!(f.laybackM >= 0 && f.laybackM <= 200)) e.laybackM = "Enter the cable layback in metres (0 to 200).";
  if (!isDay(f.calibratedOn)) e.calibratedOn = "Enter the date of the latest calibration.";
  else if (f.calibratedOn > today) e.calibratedOn = "The calibration date cannot be in the future.";
  return e;
}

// UC-17 4b: "The swath range is more than 5% of the mean swath width; the system warns that the preset should be recalibrated." A warning, not a refusal.
export const recalibrateWarning = (p: Pick<HeightPreset, "swathM" | "swathRangeM">) =>
  p.swathM > 0 && p.swathRangeM > 0.05 * p.swathM ? `The range of measurements is more than 5% of the swath width (${Math.round((p.swathRangeM / p.swathM) * 1000) / 10}%): recalibrate this preset.` : undefined;
