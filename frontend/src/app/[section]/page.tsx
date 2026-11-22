
import Link from "next/link";
import { notFound } from "next/navigation";

export const instant = false;

function DashboardView() {
  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6">

      {/* DASHBOARD HEADER */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
          Pages / Dashboard
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">
          Dashboard
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          GridPilot AI workspace and available backend functionality.
        </p>
      </div>

      {/* ACCOUNT & AUTHENTICATION */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <svg
              width="23"
              height="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </svg>
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Account & Authentication
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Available user authentication functionality
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">

          {[
            {
              title: "User Registration",
              endpoint: "POST /api/auth/register",
            },
            {
              title: "User Login",
              endpoint: "POST /api/auth/login",
            },
            {
              title: "View / Update Profile",
              endpoint: "GET / PATCH /api/auth/me",
            },
            {
              title: "Change Password",
              endpoint: "POST /api/auth/change-password",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4"
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />

                <p className="text-sm font-semibold text-slate-200">
                  {item.title}
                </p>
              </div>

              <p className="mt-2 break-all font-mono text-[10px] text-slate-500">
                {item.endpoint}
              </p>
            </div>
          ))}

        </div>
      </section>

      {/* EV SESSION MANAGEMENT */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 11 2-5h10l2 5" />
                <path d="M3 11h18v7H3z" />
                <circle cx="7" cy="18" r="1.5" />
                <circle cx="17" cy="18" r="1.5" />
              </svg>
            </div>

            <div>
              <h2 className="font-semibold text-white">
                EV Session Management
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Existing Backend EV Session functionality
              </p>
            </div>
          </div>

          <Link
            href="/ev-sessions"
            className="rounded-lg border border-emerald-500/30 px-4 py-2 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/10"
          >
            View Details →
          </Link>

        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">

          <div className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              Create EV Session
            </p>

            <p className="mt-2 font-mono text-[10px] text-slate-500">
              {"POST /api/projects/{project_id}/sessions"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              View EV Sessions
            </p>

            <p className="mt-2 font-mono text-[10px] text-slate-500">
              {"GET /api/projects/{project_id}/sessions"}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              Import CSV
            </p>

            <p className="mt-2 font-mono text-[10px] text-slate-500">
              {"POST /api/projects/{project_id}/sessions/import-csv"}
            </p>
          </div>

        </div>

        {/* PROJECT ID REQUIREMENT */}
        <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4">

          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-amber-400">!</span>

            <div>
              <h3 className="text-sm font-semibold text-amber-300">
                Existing Project ID Required
              </h3>

              <p className="mt-2 text-xs leading-6 text-slate-400">
                The EV Session API requires a valid existing project_id.
                Project Management API is not currently available in the
                Backend routes we reviewed. We will not generate a fake
                project ID or create any project from the Frontend.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* BACKEND SCOPE */}
      <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">

        <h2 className="font-semibold text-white">
          Current Backend Scope
        </h2>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          This Dashboard only represents functionality already implemented
          in the existing GridPilot AI Backend. No demo statistics,
          sample records or unsupported modules are displayed.
        </p>

      </section>

    </div>
  );
}

function EVSessionInfo() {
  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6">

      <div>
        <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
          Pages / EV Sessions
        </p>

        <h1 className="mt-2 text-3xl font-bold text-white">
          EV Session Management
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Features currently implemented in the Backend.
        </p>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">

        <h2 className="font-semibold text-white">
          Available Backend Operations
        </h2>

        <div className="mt-5 space-y-4">

          <div className="rounded-xl border border-white/10 bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              01. Manual EV Session Creation
            </p>

            <p className="mt-2 text-xs leading-6 text-slate-400">
              Required fields: arrival_time, departure_time,
              required_energy_kwh and max_charging_power_kw.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              02. EV Session Listing
            </p>

            <p className="mt-2 text-xs leading-6 text-slate-400">
              Retrieve existing EV Sessions belonging to a project.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1310] p-4">
            <p className="text-sm font-semibold text-white">
              03. CSV Import
            </p>

            <p className="mt-2 text-xs leading-6 text-slate-400">
              Import CSV files containing arrival time, departure time,
              required energy and maximum charging power.
            </p>
          </div>

        </div>
      </div>

      <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-5">

        <h3 className="text-sm font-semibold text-amber-300">
          Project ID Not Yet Confirmed
        </h3>

        <p className="mt-2 text-xs leading-6 text-slate-400">
          These Backend operations require an existing project_id.
          We must confirm the ID before enabling data submission.
          No sample Project ID or fake session data will be used.
        </p>

      </div>

      <Link
        href="/dashboard"
        className="inline-flex rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-400"
      >
        ← Back to Dashboard
      </Link>

    </div>
  );
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  if (section === "dashboard") {
    return <DashboardView />;
  }

  if (section === "ev-sessions") {
    return <EVSessionInfo />;
  }

  notFound();
}
