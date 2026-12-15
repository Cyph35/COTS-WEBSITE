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
