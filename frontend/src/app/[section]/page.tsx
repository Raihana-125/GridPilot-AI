
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

const modules: Record<string, { title: string; description: string }> = {
  dashboard: {
    title: "Dashboard",
    description: "Monitor your EV charging operations and performance.",
  },
  projects: {
    title: "Project Management",
    description: "Create and manage EV charging optimization projects.",
  },
  configuration: {
    title: "Site Configuration",
    description: "Configure site capacity and charging parameters.",
  },
  "ev-sessions": {
    title: "EV Session Management",
    description: "Import and validate EV charging sessions.",
  },
  tariff: {
    title: "Electricity Tariff",
    description: "Configure electricity pricing.",
  },
  forecast: {
    title: "Demand Forecast",
    description: "Visualize forecasted charging demand.",
  },
  schedule: {
    title: "Charging Schedule",
    description: "Generate optimized charging schedules.",
  },
  comparison: {
    title: "Evaluation & Comparison",
    description: "Compare optimization algorithms.",
  },
  reports: {
    title: "Reports & Export",
    description: "Review and export evaluation reports.",
  },
};

type IconName =
  | "car"
  | "zap"
  | "activity"
  | "wallet"
  | "chart"
  | "settings"
  | "upload"
  | "calendar";

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "car" && (
        <>
          <path d="m5 11 1.5-5h11l1.5 5" />
          <path d="M3 11h18v8H3z" />
          <path d="M6 19v2m12-2v2M3 15h3m12 0h3" />
          <circle cx="7" cy="15" r="1" />
          <circle cx="17" cy="15" r="1" />
        </>
      )}
      {name === "zap" && <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" />}
      {name === "activity" && (
        <path d="M3 12h4l3-8 4 16 3-8h4" />
      )}
      {name === "wallet" && (
        <>
          <rect x="3" y="5" width="18" height="15" rx="2" />
          <path d="M3 9h18m-5 5h2" />
        </>
      )}
      {name === "chart" && (
        <>
          <path d="M3 3v18h18" />
          <path d="m7 14 4-4 4 3 6-7" />
        </>
      )}
      {name === "settings" && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1 1.2 1-1.5 2.6-1.5-.6a8 8 0 0 1-1.8 1l-.3 1.6h-3l-.3-1.6a8 8 0 0 1-1.8-1l-1.5.6L7.5 16l1.2-1a8 8 0 0 1 0-2l-1.2-1L9 9.4l1.5.6a8 8 0 0 1 1.8-1l.3-1.6h3l.3 1.6a8 8 0 0 1 1.8 1l1.5-.6 1.5 2.6-1.2 1a8 8 0 0 1-.1 2Z" />
        </>
      )}
      {name === "upload" && (
        <>
          <path d="M12 16V4m-5 5 5-5 5 5" />
          <path d="M4 16v4h16v-4" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </>
      )}
    </svg>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: IconName;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 transition hover:border-emerald-500/30">
      <div className="flex items-center justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
          <Icon name={icon} className="h-6 w-6" />
        </div>
        <span className="rounded-md bg-white/5 px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-500">
          NO DATA
        </span>
      </div>

      <p className="mt-5 text-sm text-slate-400">{title}</p>
      <h3 className="mt-1 text-3xl font-bold tracking-tight text-white">
        {value}
      </h3>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

function DashboardView() {
  return (
    <div className="space-y-6">
      {/* DASHBOARD HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
            Pages / Dashboard
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Your EV charging optimization at a glance.
          </p>
        </div>

        <Link
          href="/projects"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-[#06130D] transition hover:bg-emerald-400"
        >
          <span className="text-lg">+</span>
          New Project
        </Link>
      </div>

      {/* CONNECTION STATUS */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <div>
            <p className="text-sm font-semibold text-amber-300">
              Backend connection pending
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Dashboard will display operational data after API integration.
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-amber-300">
          NOT CONNECTED
        </span>
      </div>

      {/* KPI CARDS */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">
            Charging Statistics
          </h2>
          <span className="text-xs text-slate-500">4 Metrics</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total EV Sessions"
            value="—"
            subtitle="Awaiting session data"
            icon="car"
          />
          <MetricCard
            title="Total Energy"
            value="— kWh"
            subtitle="Awaiting energy data"
            icon="zap"
          />
          <MetricCard
            title="Peak Load"
            value="— kW"
            subtitle="Awaiting load data"
            icon="activity"
          />
          <MetricCard
            title="Estimated Cost"
            value="—"
            subtitle="Awaiting tariff data"
            icon="wallet"
          />
        </div>
      </section>

      {/* MAIN CHARTS */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* CHARGING LOAD CHART */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-white">
                Charging Load Overview
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Energy demand throughout the day
              </p>
            </div>

            <span className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
              Daily Overview
            </span>
          </div>

          <div className="mt-6 flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0D1310]">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
              <Icon name="chart" className="h-6 w-6" />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-300">
              No charging data available
            </p>
            <p className="mt-2 max-w-sm text-center text-xs text-slate-500">
              Import EV sessions to visualize your actual charging load.
            </p>
            <Link
              href="/ev-sessions"
              className="mt-4 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Import EV Sessions →
            </Link>
          </div>
        </div>

        {/* SITE POWER */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5">
          <h2 className="font-semibold text-white">
            Site Power Utilization
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Configured site capacity
          </p>

          <div className="mt-8 flex flex-col items-center justify-center">
            <div className="flex h-40 w-40 items-center justify-center rounded-full border-[12px] border-dashed border-white/10">
              <div className="text-center">
                <p className="text-3xl font-bold text-white">—</p>
                <p className="mt-1 text-xs text-slate-500">Utilization</p>
              </div>
            </div>
            <p className="mt-7 text-sm font-semibold text-slate-300">
              Capacity not configured
            </p>
            <Link
              href="/configuration"
              className="mt-4 rounded-lg border border-emerald-500/30 px-4 py-2 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/10"
            >
              Configure Site →
            </Link>
          </div>
        </div>
      </section>

      {/* FORECAST AND QUICK ACTIONS */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-400/10 text-purple-400">
              <Icon name="activity" />
            </div>
            <div>
              <h2 className="font-semibold text-white">Demand Forecast</h2>
              <p className="text-xs text-slate-500">
                AI-powered energy demand prediction
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-dashed border-white/10 bg-[#0D1310] p-8 text-center">
            <p className="text-sm text-slate-400">
              Forecast data is not available yet.
            </p>
            <Link
              href="/forecast"
              className="mt-3 inline-block text-xs font-semibold text-emerald-400"
            >
              Open Forecast Module →
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-5">
          <h2 className="font-semibold text-white">Quick Actions</h2>
          <p className="mt-1 text-xs text-slate-500">
            Access your main workspace modules
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Link
              href="/projects"
              className="rounded-xl border border-white/10 bg-[#0D1310] p-4 transition hover:border-emerald-500/40"
            >
              <Icon name="car" className="h-6 w-6 text-emerald-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                Projects
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Manage projects
              </p>
            </Link>

            <Link
              href="/ev-sessions"
              className="rounded-xl border border-white/10 bg-[#0D1310] p-4 transition hover:border-emerald-500/40"
            >
              <Icon name="upload" className="h-6 w-6 text-emerald-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                Import Data
              </p>
              <p className="mt-1 text-xs text-slate-500">
                EV sessions
              </p>
            </Link>

            <Link
              href="/schedule"
              className="rounded-xl border border-white/10 bg-[#0D1310] p-4 transition hover:border-emerald-500/40"
            >
              <Icon name="calendar" className="h-6 w-6 text-emerald-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                Schedule
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Charging plan
              </p>
            </Link>

            <Link
              href="/comparison"
              className="rounded-xl border border-white/10 bg-[#0D1310] p-4 transition hover:border-emerald-500/40"
            >
              <Icon name="chart" className="h-6 w-6 text-emerald-400" />
              <p className="mt-3 text-sm font-semibold text-white">
                Evaluation
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Compare results
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* RECENT EV SESSIONS */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151C19]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] p-5">
          <div>
            <h2 className="font-semibold text-white">
              Recent EV Sessions
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest charging activity
            </p>
          </div>

          <Link
            href="/ev-sessions"
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            View All →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] text-xs text-slate-400">
              <tr>
                <th className="px-5 py-4">Session ID</th>
                <th className="px-5 py-4">Arrival</th>
                <th className="px-5 py-4">Departure</th>
                <th className="px-5 py-4">Energy</th>
                <th className="px-5 py-4">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-12 text-center text-sm text-slate-500"
                >
                  No EV sessions imported yet. Import your charging dataset
                  to view session records here.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function SectionPage() {
  const params = useParams<{ section: string }>();
  const section = params.section;
  const page = modules[section];

  if (!page) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#151C19] p-8">
        <h2 className="text-xl font-bold text-white">Page not found</h2>
        <Link
          href="/dashboard"
          className="mt-4 inline-block text-sm font-semibold text-emerald-400"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  if (section === "dashboard") {
    return <DashboardView />;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          GridPilot AI / Workspace
        </p>
        <h1 className="mt-2 text-2xl font-bold text-white">
          {page.title}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {page.description}
        </p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#151C19] p-8">
        <p className="text-sm text-slate-300">
          {page.title} module
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          This module is awaiting its functional implementation and
          backend integration. No sample records are displayed.
        </p>
      </div>
    </div>
  );
}
