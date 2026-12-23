import { CircleDashed, Circle, CircleAlert, TriangleAlert, OctagonAlert } from "lucide-react";
import { AIMS_2024, labelOf, type LevelKey, type LevelRange } from "./logic/levels";

// Level is always icon + words, never colour alone. Quiet text colour, no filled chips. Colours follow the method PDF scale,
// by severity; the words come from the threshold set (Dumas Confirmed outbreak takes the severe style).
export const LEVELS: Record<LevelKey, { Icon: typeof Circle; text: string }> = {
  none: { Icon: CircleDashed, text: "text-slate-600" },
  no: { Icon: Circle, text: "text-emerald-700" },
  potential: { Icon: CircleAlert, text: "text-yellow-800" },
  established: { Icon: TriangleAlert, text: "text-orange-700" },
  severe: { Icon: OctagonAlert, text: "text-red-700" },
};

/** "Non-outbreak to Potential outbreak", or one level when both ends of the range fall in it (Table 14a). The words were stored
 * with the range; a range saved before that (or one level from an older report) is AIMS. */
export const rangeLabel = (r: Pick<LevelRange, "low" | "high" | "label">) =>
  r.label ?? (r.low === r.high ? labelOf(r.low, AIMS_2024) : `${labelOf(r.low, AIMS_2024)} to ${labelOf(r.high, AIMS_2024)}`);

// A range takes the icon and colour of its upper end, the same end that colours the map; the words name both ends.
export function LevelBadge({ range }: { range: Pick<LevelRange, "low" | "high" | "label"> }) {
  const { Icon, text } = LEVELS[range.high];
  return <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${range.low === range.high ? "whitespace-nowrap" : ""} ${text}`}><Icon size={16} className="shrink-0" aria-hidden /> {rangeLabel(range)}</span>;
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
