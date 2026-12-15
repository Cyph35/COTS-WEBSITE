import { CircleDashed, Circle, TriangleAlert, OctagonAlert } from "lucide-react";
import type { LevelKey } from "./logic/levels";

// Level is always icon + words, never colour alone. Quiet text colour, no filled chips.
export const LEVELS: Record<LevelKey | "too_small", { label: string; Icon: typeof Circle; text: string }> = {
  none: { label: "No COTS Observed", Icon: CircleDashed, text: "text-slate-600" },
  non: { label: "Non Outbreak", Icon: Circle, text: "text-emerald-700" },
  potential: { label: "Potential Outbreak", Icon: TriangleAlert, text: "text-amber-700" },
  confirmed: { label: "Confirmed Outbreak", Icon: OctagonAlert, text: "text-red-700" },
  too_small: { label: "Area too small", Icon: CircleDashed, text: "text-slate-500" },
};

export function LevelBadge({ level }: { level: LevelKey | "too_small" }) {
  const { label, Icon, text } = LEVELS[level];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium ${text}`}><Icon size={16} aria-hidden /> {label}</span>;
}

export const LEVEL_COLOR: Record<LevelKey | "too_small" | "none_data", string> = {
  none: "#64748b", non: "#059669", potential: "#d97706", confirmed: "#dc2626", too_small: "#94a3b8", none_data: "#cbd5e1",
};

const TIERS = {
  A: { label: "Tier A · Calibrated", cls: "border-brand text-brand" },
  B: { label: "Tier B · Estimate", cls: "border-slate-300 text-slate-700" },
  C: { label: "Tier C · Counts only", cls: "border-slate-300 text-slate-500" },
} as const;
export function TierBadge({ tier }: { tier: "A" | "B" | "C" }) {
  return <span className={`inline-flex whitespace-nowrap rounded border px-1.5 py-0.5 text-xs font-medium ${TIERS[tier].cls}`}>{TIERS[tier].label}</span>;
}
