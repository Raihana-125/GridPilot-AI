"use client";

import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({
  children,
  footer,
}: {
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080D0B] text-slate-100">

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-emerald-500/[0.09] blur-3xl" />
        <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-teal-400/[0.07] blur-3xl" />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-7xl items-center gap-12 px-5 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:px-12">

        <section className="hidden flex-col justify-between py-10 lg:flex">

          <Link href="/login" className="flex w-fit items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-[#06130D]">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
              </svg>
            </div>

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                GridPilot <span className="text-emerald-400">AI</span>
              </h1>
              <p className="mt-0.5 text-[10px] font-semibold tracking-[2px] text-slate-500">
                EV MANAGEMENT
              </p>
            </div>
          </Link>

          <div className="max-w-xl">
            <p className="text-xs font-bold tracking-[3px] text-emerald-400">
              INTELLIGENT EV CHARGING
            </p>

            <h2 className="mt-7 text-5xl font-bold leading-[1.2] tracking-tight text-white">
              Smarter energy decisions.
              <span className="mt-2 block text-emerald-400">
                Better EV operations.
              </span>
            </h2>

            <p className="mt-7 max-w-lg text-base leading-8 text-slate-400">
              Manage charging projects, monitor energy demand and
              optimize electric vehicle charging operations from
              one intelligent workspace.
            </p>

            <div className="mt-12 grid grid-cols-3 gap-3">

              {[
                ["01", "PLAN"],
                ["02", "MONITOR"],
                ["03", "OPTIMIZE"],
              ].map(([number, label]) => (
                <div
                  key={number}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
                >
                  <p className="text-xs font-bold text-emerald-400">
                    {number}
                  </p>
                  <p className="mt-3 text-[10px] font-bold tracking-[1.5px] text-slate-400">
                    {label}
                  </p>
                </div>
              ))}

            </div>
          </div>

          <p className="text-xs text-slate-600">
            © 2026 GridPilot AI · EV Optimization Platform
          </p>

        </section>

        <section className="mx-auto w-full max-w-md">

          <Link href="/login" className="mb-8 flex w-fit items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-[#06130D]">
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
              </svg>
            </div>
            <span className="text-xl font-bold text-white">
              GridPilot <span className="text-emerald-400">AI</span>
            </span>
          </Link>

          <div className="rounded-3xl border border-white/[0.09] bg-[#101714]/95 p-6 shadow-2xl shadow-black/30 sm:p-9">
            {children}
          </div>

          <div className="mt-7 text-center text-sm text-slate-400">
            {footer}
          </div>

          <p className="mt-8 text-center text-[10px] tracking-wide text-slate-600">
            GRIDPILOT AI · EV CHARGING OPTIMIZATION
          </p>

        </section>

      </div>
    </main>
  );
}
