import { CircleDashed, Circle, CircleAlert, TriangleAlert, OctagonAlert } from "lucide-react";
import type { LevelKey, LevelRange } from "./logic/levels";

// Level is always icon + words, never colour alone. Quiet text colour, no filled chips. Colours follow the method PDF scale.
export const LEVELS: Record<LevelKey, { label: string; Icon: typeof Circle; text: string }> = {
  none: { label: "No COTS Observed", Icon: CircleDashed, text: "text-slate-600" },
  no: { label: "No Outbreak", Icon: Circle, text: "text-emerald-700" },
  potential: { label: "Potential Outbreak", Icon: CircleAlert, text: "text-yellow-800" },
  established: { label: "Established Outbreak", Icon: TriangleAlert, text: "text-orange-700" },
  severe: { label: "Severe Outbreak", Icon: OctagonAlert, text: "text-red-700" },
};

/** "Established Outbreak to Severe Outbreak", or one level when both ends of the range fall in it (Table 14a). */
export const rangeLabel = (r: Pick<LevelRange, "low" | "high">) => (r.low === r.high ? LEVELS[r.low].label : `${LEVELS[r.low].label} to ${LEVELS[r.high].label}`);

// A range takes the icon and colour of its upper end, the same end that colours the map; the words name both ends.
export function LevelBadge({ level, to = level }: { level: LevelKey; to?: LevelKey }) {
  const { Icon, text } = LEVELS[to];
  return <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${level === to ? "whitespace-nowrap" : ""} ${text}`}><Icon size={16} className="shrink-0" aria-hidden /> {rangeLabel({ low: level, high: to })}</span>;
}

export const LEVEL_COLOR: Record<LevelKey | "none_data", string> = {
  none: "#64748b", no: "#16a34a", potential: "#eab308", established: "#ea580c", severe: "#dc2626", none_data: "#cbd5e1",
};

const TIERS = {
  A: { label: "Tier A · Calibrated", cls: "border-brand text-brand" },
  B: { label: "Tier B · Count and path", cls: "border-slate-300 text-slate-700" },
  C: { label: "Tier C · Counts only", cls: "border-slate-300 text-slate-500" },
} as const;
export function TierBadge({ tier }: { tier: "A" | "B" | "C" }) {
  return <span className={`inline-flex whitespace-nowrap rounded border px-1.5 py-0.5 text-xs font-medium ${TIERS[tier].cls}`}>{TIERS[tier].label}</span>;
}
