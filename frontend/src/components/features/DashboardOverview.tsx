"use client";

import { useEffect, useMemo, useState } from "react";

type DashboardData = {
  username: string;
  total_projects: number;
  total_sessions: number;
  total_energy_kwh: number;
  energy_usage: { date: string; energy_kwh: number; sessions: number }[];
  top_projects: { project_id: number; project_name: string; energy_kwh: number }[];
  recent_activity: { type: string; title: string; description: string; timestamp: string | null }[];
};

const number = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
const shortDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const timeAgo = (value: string | null) => {
  if (!value) return "Recently";
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

function Icon({ name }: { name: "folder" | "clock" | "bolt" | "coin" | "warning" | "check" | "leaf" }) {
  const paths: Record<string, React.ReactNode> = {
    folder: <><path d="M3 7h7l2 2h9v10H3z" /><path d="M3 7V5a2 2 0 0 1 2-2h4l2 2h3" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7z" />,
    coin: <><circle cx="12" cy="12" r="9" /><path d="M15 8.5c-.7-.6-1.6-.9-2.7-.9-1.4 0-2.4.7-2.4 1.8 0 2.8 5.1 1.1 5.1 4 0 1.2-1.1 2.1-2.8 2.1-1.2 0-2.2-.4-3-1.1M12 6v12" /></>,
    warning: <><path d="m12 3 9 17H3z" /><path d="M12 9v4m0 3h.01" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    leaf: <><path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 8-8 8-16Z" /><path d="M4 21c3-5 6-8 12-12" /></>,
  };
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-[#245C43]/15 bg-[#FFF9E9] ${className}`}>{children}</section>;
}

export default function DashboardOverview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [range, setRange] = useState("7");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/summary", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.detail || "Unable to load dashboard data.");
        return result as DashboardData;
      })
      .then((result) => { if (active) setData(result); })
      .catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Unable to load dashboard data."); });
    return () => { active = false; };
  }, []);

  const chartData = useMemo(() => {
    const all = data?.energy_usage ?? [];
    return range === "7" ? all.slice(-7) : all.slice(-30);
  }, [data, range]);
  const maxEnergy = Math.max(1, ...chartData.map((item) => item.energy_kwh));
  const maxSessions = Math.max(1, ...chartData.map((item) => item.sessions));
  const maxProjectEnergy = Math.max(1, ...(data?.top_projects ?? []).map((item) => item.energy_kwh));

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4 text-[#183B2D]">
      <div className="mb-5">
        <p className="text-[10px] font-semibold uppercase tracking-[1.7px] text-[#52685A]">Welcome back,</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{data?.username || "Your Dashboard"}</h1>
        {error && <p role="alert" className="mt-2 text-xs text-[#B94E32]">{error}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Projects", value: data ? number(data.total_projects) : "—", change: "Your projects", icon: "folder" as const },
          { label: "Total Sessions", value: data ? number(data.total_sessions) : "—", change: "EV sessions recorded", icon: "clock" as const },
          { label: "Total Energy (kWh)", value: data ? number(data.total_energy_kwh) : "—", change: "Sum of required session energy", icon: "bolt" as const },
          { label: "Est. Cost Savings", value: "----", change: "Coming soon", icon: "coin" as const },
        ].map((item) => (
          <Panel key={item.label} className="flex h-[112px] w-full items-center gap-3 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#C85F3D] text-white"><Icon name={item.icon} /></span>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wide text-[#52685A]">{item.label}</p>
              <p className="mt-0.5 text-[23px] font-bold leading-7 tabular-nums">{item.value}</p>
              <p className="mt-1 text-[10px] text-[#52685A]">{item.change}</p>
            </div>
          </Panel>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold">Energy Usage Overview <span className="text-[10px] font-normal text-[#52685A]">ⓘ</span></h2>
            <select value={range} onChange={(event) => setRange(event.target.value)} className="rounded-lg border border-[#245C43]/20 bg-[#FFF9E9] px-3 py-2 text-[10px] text-[#183B2D] outline-none"><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select>
          </div>
          <div className="mt-3 flex items-center gap-4 text-[10px]"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-[#174B35]" />Total Energy (kWh)</span><span className="flex items-center gap-2"><i className="h-[2px] w-3 bg-[#C85F3D]" />Sessions</span></div>
          <div className="mt-3 overflow-hidden">
            <div className="grid grid-cols-[28px_1fr_28px] gap-2">
              <div className="flex flex-col justify-between pb-6 pt-1 text-[8px] text-[#52685A]"><span>{number(maxEnergy)}</span><span>{number(maxEnergy * .66)}</span><span>{number(maxEnergy * .33)}</span><span>0</span></div>
              <div className="relative h-[174px] border-b border-[#245C43]/20">
                {[0, 1, 2, 3].map((n) => <div key={n} className="absolute right-0 left-0 border-t border-[#245C43]/10" style={{ top: `${n * 30}%` }} />)}
                <div className="absolute inset-0 flex items-end justify-around gap-1 px-1">
                  {chartData.map((item) => <div key={item.date} className="relative flex h-full min-w-0 flex-1 items-end justify-center"><div className="w-[55%] max-w-10 rounded-t-sm bg-[#174B35]" style={{ height: `${Math.max(2, (item.energy_kwh / maxEnergy) * 82)}%` }} /><span className="absolute -bottom-5 whitespace-nowrap text-[8px] text-[#52685A]">{shortDate(item.date)}</span></div>)}
                </div>
                <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 700 174" preserveAspectRatio="none">
                  {chartData.length > 1 && <polyline fill="none" stroke="#C85F3D" strokeWidth="2.5" points={chartData.map((item, index) => `${(index / (chartData.length - 1)) * 680 + 10},${160 - (item.sessions / maxSessions) * 130}`).join(" ")} />}
                  {chartData.map((item, index) => <circle key={item.date} cx={chartData.length > 1 ? (index / (chartData.length - 1)) * 680 + 10 : 350} cy={160 - (item.sessions / maxSessions) * 130} r="4.5" fill="#C85F3D" />)}
                </svg>
              </div>
              <div className="flex flex-col justify-between pb-6 pt-1 text-right text-[8px] text-[#52685A]"><span>{number(maxSessions)}</span><span>{number(maxSessions * .66)}</span><span>{number(maxSessions * .33)}</span><span>0</span></div>
            </div>
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Project Summary</h2><span className="text-[10px] text-[#52685A]">View all</span></div>
          <div className="flex min-h-[190px] flex-col items-center justify-center gap-5 sm:flex-row">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full" style={{ background: "conic-gradient(#C85F3D 0 34%, #174B35 34% 68%, #E6D9AD 68% 100%)" }}>
              <div className="flex h-[104px] w-[104px] flex-col items-center justify-center rounded-full bg-[#FFF9E9] text-center"><span className="text-sm font-bold">Coming</span><span className="text-sm font-bold">Soon</span></div>
            </div>
            <div className="space-y-4 text-[11px]">
              {[ ["#174B35", "Active"], ["#C85F3D", "Completed"], ["#E6D9AD", "Draft"] ].map(([color, label]) => <div key={label} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: color }} /><span>{label}</span></div>)}
            </div>
          </div>
          <p className="text-center text-[10px] text-[#52685A]">Project status tracking is not implemented yet.</p>
        </Panel>
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        <Panel className="p-4">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Top Projects by Energy <span className="text-[10px] font-normal">(kWh)</span></h2><a href="/projects" className="text-[10px] font-medium text-[#174B35] hover:underline">View all</a></div>
          <div className="mt-5 space-y-4">
            {(data?.top_projects ?? []).length === 0 && <p className="py-8 text-center text-xs text-[#52685A]">No project energy data yet.</p>}
            {(data?.top_projects ?? []).map((project) => <div key={project.project_id} className="grid grid-cols-[minmax(90px,1fr)_2fr_auto] items-center gap-3 text-[10px]"><span className="truncate">{project.project_name}</span><div className="h-[7px] overflow-hidden rounded-full border border-[#245C43]/20"><div className="h-full rounded-full bg-[#C85F3D]" style={{ width: `${(project.energy_kwh / maxProjectEnergy) * 100}%` }} /></div><span className="whitespace-nowrap tabular-nums">{number(project.energy_kwh)} kWh</span></div>)}
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Recent Activity</h2><span className="text-[10px] text-[#52685A]">View all</span></div>
          <div className="mt-3 divide-y divide-[#245C43]/10">
            {(data?.recent_activity ?? []).length === 0 && <p className="py-8 text-center text-xs text-[#52685A]">Your recent activity will appear here.</p>}
            {(data?.recent_activity ?? []).map((activity, index) => <div key={`${activity.type}-${activity.timestamp}-${index}`} className="flex items-center gap-3 py-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${activity.type === "optimization" ? "bg-[#174B35] text-white" : activity.type === "session" ? "bg-[#C85F3D] text-white" : "bg-[#E6D9AD] text-[#174B35]"}`}><Icon name={activity.type === "optimization" ? "leaf" : activity.type === "session" ? "bolt" : "folder"} /></span><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold">{activity.title}</p><p className="truncate text-[10px] text-[#52685A]">{activity.description}</p></div><span className="whitespace-nowrap text-[9px] text-[#52685A]">{timeAgo(activity.timestamp)}</span></div>)}
          </div>
        </Panel>
      </div>

      <Panel className="p-4">
        <h2 className="text-sm font-bold">Alerts &amp; Notifications</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: "High energy demand expected", detail: "Tomorrow, 8:00 AM – 10:00 AM", kind: "warning" },
            { title: "Optimization opportunity", detail: "Potential savings insight", kind: "leaf" },
            { title: "Charger offline", detail: "Logistics Hub – Charger 03", kind: "warning" },
            { title: "All systems operational", detail: "No active issues", kind: "check" },
          ].map((item) => <div key={item.title} className={`flex min-h-[66px] items-center gap-3 rounded-lg px-3 py-2 ${item.kind === "warning" ? "bg-[#F9E6D3]" : "bg-[#EDE9D9]"}`}><span className={item.kind === "warning" ? "text-[#B95A3B]" : "text-[#174B35]"}><Icon name={item.kind as "warning" | "leaf" | "check"} /></span><div className="min-w-0"><p className="text-[10px] font-semibold">{item.title}</p><p className="mt-1 text-[9px] text-[#52685A]">{item.detail}</p></div><span className="ml-auto text-[#52685A]">›</span></div>)}
        </div>
        <p className="mt-2 text-right text-[9px] text-[#8B8068]">Illustrative notifications · Alerts module coming soon</p>
      </Panel>
    </div>
  );
}
