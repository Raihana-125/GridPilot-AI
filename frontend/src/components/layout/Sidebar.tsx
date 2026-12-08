
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type SidebarProps = {
  mobileOpen: boolean;
  onNavigate: () => void;
  username: string;
  onLogout: () => void;
  isLoggingOut: boolean;
};

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Projects", href: "/projects", icon: "projects" },
  { label: "EV Sessions", href: "/ev-sessions", icon: "car" },
  { label: "Site Configuration", href: "/site-configuration", icon: "settings" },
  { label: "Forecast & Optimization", href: "/optimization", icon: "optimization" },
];

function NavIcon({ name }: { name: string }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (name === "dashboard") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    );
  }

  if (name === "projects") {
    return (
      <svg {...common}>
        <path d="M3 7h7l2 2h9v10H3z" />
        <path d="M3 7V5a2 2 0 0 1 2-2h4l2 2h3" />
      </svg>
    );
  }

  if (name === "settings") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.09-.02a1.7 1.7 0 0 0-1.77.7l-.05.08h-3.4l-.04-.08a1.7 1.7 0 0 0-1.78-.7l-.08.02-1.7-2.94.05-.06A1.7 1.7 0 0 0 9.6 15l-.08-.04v-3.4l.08-.04a1.7 1.7 0 0 0-.34-1.88l-.05-.06 1.7-2.94.08.02a1.7 1.7 0 0 0 1.78-.7l.04-.08h3.4l.05.08a1.7 1.7 0 0 0 1.77.7l.09-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 15z" />
      </svg>
    );
  }

  if (name === "profile") {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </svg>
    );
  }

  if (name === "car") {
    return (
      <svg {...common}>
        <path d="m5 11 2-5h10l2 5" />
        <path d="M3 11h18v7H3z" />
        <circle cx="7" cy="18" r="1.5" />
        <circle cx="17" cy="18" r="1.5" />
      </svg>
    );
  }

  if (name === "optimization") {
    return (
      <svg {...common}>
        <path d="M4 19V5M4 19h16" />
        <path d="m7 15 4-4 3 2 5-7" />
        <path d="M16 6h3v3" />
      </svg>
    );
  }

  return null;
}

export default function Sidebar({
  mobileOpen,
  onNavigate,
  username,
  onLogout,
  isLoggingOut,
}: SidebarProps) {
  const pathname = usePathname();
  // Keep the account menu expanded on the Profile & Security page, matching the reference UI.
  const [accountMenuOpen, setAccountMenuOpen] = useState(pathname === "/profile");

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-[260px] shrink-0 flex-col border-r border-white/[0.06] bg-[#080D0B] text-slate-300 transition-transform duration-300 ease-in-out ${
        mobileOpen
          ? "translate-x-0"
          : "-translate-x-full"
      } lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0`}
    >
      {/* BRAND */}
      <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-[#06130D]">
          <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
          </svg>
        </div>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            GridPilot <span className="text-emerald-400">AI</span>
          </h1>

          <p className="mt-0.5 text-[9px] font-semibold tracking-[2px] text-slate-500">
            EV MANAGEMENT
          </p>
        </div>
      </div>

      {/* NAVIGATION */}
      <div className="flex-1 overflow-y-auto px-4 pt-8">
        <p className="mb-4 px-3 text-[10px] font-bold tracking-[2px] text-slate-500">
          WORKSPACE
        </p>

        <nav className="space-y-1">
          {navigation.map((item) => {
            const active = pathname === item.href || (pathname === "/profile" && item.href === "/projects");

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  setAccountMenuOpen(false);
                  onNavigate();
                }}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all duration-200 ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/20"
                    : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span
                  className={
                    active
                      ? "text-emerald-400"
                      : "text-slate-500 group-hover:text-emerald-400"
                  }
                >
                  <NavIcon name={item.icon} />
                </span>

                <span>{item.label}</span>

                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM STATUS */}
      <div className="shrink-0 p-4">
        <div className="rounded-xl border border-white/10 bg-[#101714] p-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />

            <p className="text-xs font-semibold text-slate-200">
              Backend Scope
            </p>
          </div>

          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Projects, EV sessions, forecasting and charging optimization.
          </p>
        </div>

        <div className="relative mt-3">
          {accountMenuOpen && (
            <div className="absolute bottom-[calc(100%+9px)] left-0 z-[70] w-full rounded-xl border border-white/10 bg-[#151C19] p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.45)]">
              <Link
                href="/profile"
                onClick={() => {
                  setAccountMenuOpen(true);
                  onNavigate();
                }}
                className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-xs font-medium transition ${
                  pathname === "/profile"
                    ? "bg-white/[0.08] text-white"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 21a7 7 0 0 1 14 0" />
                </svg>
                Profile &amp; Security
              </Link>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onLogout();
                }}
                disabled={isLoggingOut}
                className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-xs font-medium text-slate-300 transition hover:bg-red-500/[0.08] hover:text-red-300 disabled:opacity-50"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 17l5-5-5-5M15 12H3" />
                  <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
                </svg>
                {isLoggingOut ? "Signing out..." : "Logout"}
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={accountMenuOpen}
            aria-label="Open account menu"
            onClick={() => setAccountMenuOpen((open) => !open)}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-white/[0.06]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-[#06130D]">
              {username.slice(0, 2).toUpperCase() || "GP"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-slate-100">{username}</span>
            </span>
            <svg className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${accountMenuOpen ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </button>
        </div>
      </div>
    </aside>
  );
}
