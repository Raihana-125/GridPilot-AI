
"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Sidebar from "./Sidebar";

const pageTitles: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  configuration: "Configuration",
  "ev-sessions": "EV Sessions",
  tariff: "Electricity Tariff",
  forecast: "Demand Forecast",
  schedule: "Charging Schedule",
  comparison: "Evaluation & Comparison",
  reports: "Reports",
};

export default function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const currentSection = pathname.split("/")[1] || "dashboard";
  const title = pageTitles[currentSection] || "GridPilot AI";

  return (
    <div className="min-h-screen bg-[#0B0F0E] text-slate-100">

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      <div className="flex min-h-screen">

        {/* SIDEBAR */}
        <Sidebar
          mobileOpen={mobileOpen}
          onNavigate={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">

          {/* HEADER */}
          <header className="sticky top-0 z-30 flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 bg-[#101714] px-4 sm:px-6 lg:px-8">

            <div className="flex items-center gap-3">

              {/* MOBILE MENU */}
              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-slate-500">
                  GridPilot AI / Workspace
                </p>

                <h2 className="mt-1 text-lg font-bold text-white">
                  {title}
                </h2>
              </div>
            </div>

            {/* HEADER RIGHT */}
            <div className="hidden items-center gap-3 sm:flex">

              <div className="text-right">
                <p className="text-xs font-semibold text-slate-200">
                  EV Charging Platform
                </p>

                <p className="mt-1 text-[10px] text-slate-500">
                  Frontend Workspace
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-sm font-bold text-[#06130D]">
                GP
              </div>

            </div>
          </header>

          {/* PAGE CONTENT */}
          <main className="w-full flex-1 bg-[#0B0F0E] p-4 sm:p-6 lg:p-8">
            {children}
          </main>

          {/* FOOTER */}
          <footer className="border-t border-white/10 bg-[#101714] px-6 py-4">

            <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
              <p>© 2026 GridPilot AI</p>
              <p>EV Charging Optimization Platform</p>
            </div>

          </footer>

        </div>
      </div>
    </div>
  );
}
