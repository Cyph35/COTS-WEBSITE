import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { LogOut, Menu, Waves, X } from "lucide-react";
import { useAuth } from "./auth";
import { BRAND } from "./branding";
import { NAV, ROLE_LABEL } from "./nav";
import { restoreDemo } from "./store";
import { DemoButton } from "./ui";

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const items = NAV[user.role];
  const link = (on: boolean) => `flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm ${on ? "bg-brand/10 font-semibold text-brand" : "text-slate-700 hover:bg-slate-100"}`;

  const menu = (
    <>
      <nav aria-label="Main" className="flex-1 space-y-0.5">
        {items.map(({ to, label, Icon, built }) => built ? (
          <NavLink key={to} to={to} end={to === "/"} onClick={() => setOpen(false)} className={({ isActive }) => link(isActive)}><Icon size={18} aria-hidden /> {label}</NavLink>
        ) : (
          <div key={to} className="flex min-h-11 items-center gap-2.5 px-3 text-sm text-slate-400"><Icon size={18} aria-hidden /> {label}<span className="ml-auto text-[11px] uppercase tracking-wide">soon</span></div>
        ))}
      </nav>
      <div className="border-t border-line pt-3">
        <div className="px-3 pb-2"><div className="truncate text-sm font-medium">{user.name}</div><div className="text-xs text-muted">{ROLE_LABEL[user.role]}</div></div>
        <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-md px-3 text-sm text-slate-700 hover:bg-slate-100"><LogOut size={18} aria-hidden /> Sign out</button>
      </div>
    </>
  );
  const brand = <div className="flex items-center gap-2 text-base font-semibold text-brand-dark"><Waves size={20} className="text-brand" aria-hidden /> {BRAND.app}</div>;

  return (
    <div className="min-h-screen md:flex">
      {/* Sticky, screen-high sidebar: otherwise long pages push the account block and Sign out below the screen. */}
      <aside className="hidden w-60 print:hidden! shrink-0 flex-col overflow-y-auto border-r border-line bg-white p-3 md:sticky md:top-0 md:flex md:h-dvh">
        <div className="px-3 pb-5 pt-2">{brand}</div>{menu}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="print:hidden flex items-center justify-between border-b border-line bg-white px-4 py-1.5 md:px-8">
          <button className="rounded-md px-2 md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
          <div className="hidden text-sm text-muted md:block">{user.org}</div>
          <details className="relative">
            <summary className="cursor-pointer list-none rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Demo data ▾</summary>
            <div className="absolute right-0 z-[1000] mt-2 w-64 space-y-2 rounded-md border border-line bg-white p-3 text-sm shadow-lg">
              <p className="text-muted">Everything shown is demo data, saved only in this browser.</p>
              <DemoButton className="w-full" onClick={async () => { if (confirm("Put back the demo accounts and surveys? Changes made in this browser are lost, and you are signed out.")) { await restoreDemo(); location.assign(import.meta.env.BASE_URL); } }}>Restore demo data</DemoButton>
            </div>
          </details>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8"><Outlet /></main>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white p-3">
            <div className="flex items-center justify-between px-3 pb-5 pt-2">{brand}<button aria-label="Close menu" onClick={() => setOpen(false)}><X /></button></div>{menu}
          </aside>
        </div>
      )}
    </div>
  );
}
