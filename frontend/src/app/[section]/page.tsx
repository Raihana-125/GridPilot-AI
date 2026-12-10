import Link from "next/link";
import { notFound } from "next/navigation";

const modules = [
  {
    title: "Project Management",
    description: "Create and manage the EV charging projects that own your sessions, site settings and schedule runs.",
    href: "/projects",
    tag: "Project workspace",
  },
  {
    title: "EV Session Management",
    description: "Create sessions manually, import CSV records and validate charging windows before optimization.",
    href: "/ev-sessions",
    tag: "Input data",
  },
  {
    title: "Site Configuration",
    description: "Set site power limits, time-slot duration, timezone and electricity tariff schedules.",
    href: "/site-configuration",
    tag: "Operating constraints",
  },
  {
    title: "Forecasting & Optimization",
    description: "Generate demand forecasts, run charging optimization, compare FCFS and Equal-Share baselines, and review evaluation metrics.",
    href: "/optimization",
    tag: "Algorithm workspace",
  },
  {
    title: "Profile & Security",
    description: "Review account information and manage profile or password settings.",
    href: "/profile",
    tag: "Account",
  },
];

function DashboardView() {
  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-7">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[2px] text-[#174B35]">
          GRIDPILOT AI / WORKSPACE
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#183B2D]">
          Dashboard
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#3F5A49]">
          Manage EV charging projects, prepare session data and run intelligent charging forecasts and optimization.
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {modules.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-5 transition hover:border-[#245C43]/40 hover:bg-[#EDE4CE]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="rounded-lg border border-[#245C43]/20 bg-[#174B35]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#245C43]">
                {item.tag}
              </span>
              <span className="text-lg text-[#52685A] transition group-hover:translate-x-1 group-hover:text-[#245C43]">
                →
              </span>
            </div>
            <h2 className="mt-5 text-lg font-semibold text-[#183B2D]">{item.title}</h2>
            <p className="mt-2 min-h-[66px] text-xs leading-6 text-[#3F5A49]">
              {item.description}
            </p>
            <p className="mt-5 text-xs font-semibold text-[#245C43]">
              Open module →
            </p>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#183B2D]">Recommended workflow</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["01", "Create Project", "Start with a project workspace."],
            ["02", "Configure Site", "Set power limits and tariffs."],
            ["03", "Add EV Sessions", "Import or create charging sessions."],
            ["04", "Run Optimization", "Forecast, optimize and evaluate schedules."],
          ].map(([number, title, description]) => (
            <div key={number} className="rounded-xl border border-[#245C43]/10 bg-[#FFF9E9] p-4">
              <p className="font-mono text-xs text-[#174B35]">{number}</p>
              <h3 className="mt-3 text-sm font-semibold text-[#183B2D]">{title}</h3>
              <p className="mt-1 text-xs leading-5 text-[#52685A]">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  if (section === "dashboard") return <DashboardView />;

  notFound();
}
