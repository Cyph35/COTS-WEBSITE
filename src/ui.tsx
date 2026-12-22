import type { ReactNode } from "react";

export const inputCls = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-brand";
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">{label}{children}
      {hint && !error && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-700">{error}</span>}
    </label>
  );
}

// One look for every demo-only control, so presenters and reviewers can tell them from real actions.
export function DemoButton({ children, onClick, className = "" }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`inline-flex h-9 items-center gap-2 rounded-md border border-dashed border-amber-400 bg-amber-50 px-3 text-sm font-medium text-amber-900 hover:bg-amber-100 ${className}`}>
      <span className="rounded bg-amber-200 px-1.5 text-[10px] font-semibold uppercase tracking-wide">Demo</span>{children}</button>
  );
}
