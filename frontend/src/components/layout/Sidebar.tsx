
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type SidebarProps = {
  mobileOpen: boolean;
  onNavigate: () => void;
};

const navigation = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Projects", href: "/projects", icon: "projects" },
  { label: "Configuration", href: "/configuration", icon: "settings" },
  { label: "EV Sessions", href: "/ev-sessions", icon: "car" },
  { label: "Electricity Tariff", href: "/tariff", icon: "tariff" },
  { label: "Demand Forecast", href: "/forecast", icon: "forecast" },
  { label: "Charging Schedule", href: "/schedule", icon: "calendar" },
  { label: "Evaluation & Comparison", href: "/comparison", icon: "compare" },
  { label: "Reports", href: "/reports", icon: "reports" },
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

  switch (name) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );

    case "projects":
      return (
        <svg {...common}>
          <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      );

    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1 1.2.9-1.5 2.6-1.5-.6a8 8 0 0 1-2 .9l-.3 1.6h-3l-.3-1.6a8 8 0 0 1-2-.9l-1.5.6-1.5-2.6 1.2-.9a8 8 0 0 1 0-2.1l-1.2-.9 1.5-2.6 1.5.6a8 8 0 0 1 2-.9l.3-1.6h3l.3 1.6a8 8 0 0 1 2 .9l1.5-.6 1.5 2.6-1.2.9a8 8 0 0 1 0 2z" />
        </svg>
      );

    case "car":
      return (
        <svg {...common}>
          <path d="m5 11 2-5h10l2 5" />
          <path d="M3 11h18v7H3z" />
          <circle cx="7" cy="18" r="1.5" />
          <circle cx="17" cy="18" r="1.5" />
        </svg>
      );

    case "tariff":
      return (
        <svg {...common}>
          <path d="M13 2 4 13h7l-1 9 10-12h-7z" />
        </svg>
      );

    case "forecast":
      return (
        <svg {...common}>
          <path d="M3 17 9 11l4 3 8-9" />
          <path d="M15 5h6v6" />
          <path d="M3 3v18h18" />
        </svg>
      );

    case "calendar":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      );

    case "compare":
      return (
        <svg {...common}>
          <path d="M12 3v18M5 6h14M7 6l-4 8h8L7 6zm10 0-4 8h8l-4-8zM8 21h8" />
        </svg>
      );

    case "reports":
      return (
        <svg {...common}>
          <path d="M6 3h9l5 5v13H6z" />
          <path d="M15 3v5h5M9 13h7M9 17h7" />
        </svg>
      );

    default:
      return null;
  }
}

export default function Sidebar({
  mobileOpen,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-[260px] shrink-0 flex-col border-r border-white/[0.06] bg-[#080D0B] text-slate-300 transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0 ${
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      }`}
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
            const active =
              pathname === item.href ||
              pathname.startsWith(item.href + "/") ||
              (item.href === "/dashboard" && pathname === "/");

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all duration-200 ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/20"
                    : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <span
                  className={`transition-colors ${
                    active
                      ? "text-emerald-400"
                      : "text-slate-500 group-hover:text-emerald-400"
                  }`}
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
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <p className="text-xs font-semibold text-slate-200">
              Frontend Workspace
            </p>
          </div>

          <p className="mt-2 text-[11px] leading-5 text-slate-500">
            Backend API integration is pending.
          </p>
        </div>

        <p className="mt-4 text-center text-[10px] text-slate-600">
          GridPilot AI · EV Optimization
        </p>
      </div>
    </aside>
  );
}
