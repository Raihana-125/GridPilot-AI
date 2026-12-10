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
    <main className="min-h-screen bg-[#F7F0DC] text-[#123D2B]">
      <div className="grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
        {/* Brand panel: all text is cream/white on forest green for clear contrast. */}
        <section className="relative flex min-h-[420px] flex-col justify-between overflow-hidden bg-[#123D2B] px-7 py-9 text-[#F7F0DC] sm:px-12 sm:py-12 lg:min-h-screen lg:px-16 lg:py-14 xl:px-24">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12]">
            <div className="absolute -left-36 top-1/4 h-[430px] w-[430px] rounded-full border-[28px] border-[#F7F0DC]" />
            <div className="absolute -left-20 top-[34%] h-[300px] w-[300px] rounded-full border border-[#F7F0DC]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(247,240,220,0.12)_1px,transparent_1px)] bg-[size:18px_18px]" />
          </div>

          <Link href="/login" className="relative z-10 flex w-fit items-center gap-4 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C66A4A]">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C66A4A] text-white shadow-lg shadow-black/15">
              <svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F7F0DC] sm:text-3xl">
                GridPilot AI
              </h1>
              <p className="mt-1 text-[10px] font-bold tracking-[3px] text-[#F7F0DC]/85">
                EV MANAGEMENT
              </p>
              <p className="mt-1 text-[9px] tracking-[2.5px] text-[#F7F0DC]/65">
                INTELLIGENT EV CHARGING
              </p>
            </div>
          </Link>

          <div className="relative z-10 my-12 max-w-2xl lg:my-0">
            <p className="text-xs font-bold tracking-[3px] text-[#D98A6D]">
              INTELLIGENT EV CHARGING
            </p>
            <h2 className="mt-6 font-serif text-4xl font-bold leading-[1.14] tracking-tight text-[#F7F0DC] sm:text-5xl xl:text-[58px]">
              Smarter charging.
              <span className="mt-2 block">Better EV operations.</span>
            </h2>
            <p className="mt-7 max-w-xl text-base leading-8 text-[#F7F0DC]/90 sm:text-lg">
              Manage charging projects, monitor energy demand and optimize electric vehicle charging operations from one intelligent workspace.
            </p>

            <div className="mt-10 grid max-w-xl grid-cols-3 gap-3 sm:mt-12 sm:gap-5">
              {[
                ["01", "PLAN", "Strategic planning"],
                ["02", "MONITOR", "Live insights"],
                ["03", "OPTIMIZE", "AI-powered"],
              ].map(([number, label, description]) => (
                <div key={number} className="min-w-0 border-t border-[#F7F0DC]/25 pt-4">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C66A4A]/65 text-sm font-bold text-[#E7A184]">
                    {number}
                  </span>
                  <p className="mt-4 text-[10px] font-bold tracking-[1.5px] text-[#F7F0DC] sm:text-xs">{label}</p>
                  <p className="mt-2 text-xs leading-5 text-[#F7F0DC]/75 sm:text-sm">{description}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="relative z-10 text-xs text-[#F7F0DC]/75">
            © 2026 GridPilot AI · EV Optimization Platform
          </p>
        </section>

        {/* Form panel: cream background with forest-green typography. */}
        <section className="flex min-h-[560px] flex-col items-center justify-center bg-[#F7F0DC] px-5 py-12 sm:px-10 lg:min-h-screen lg:px-12 xl:px-20">
          <div className="w-full max-w-[500px]">
            <Link href="/login" className="mb-8 flex w-fit items-center gap-3 lg:hidden">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C66A4A] text-white">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
                </svg>
              </span>
              <span className="text-xl font-bold text-[#123D2B]">GridPilot AI</span>
            </Link>

            <div className="rounded-[28px] border border-[#123D2B]/10 bg-[#FBF7E9] p-6 shadow-[0_24px_70px_rgba(18,61,43,0.12)] sm:p-9 lg:p-10">
              {children}
            </div>

            <div className="mt-7 text-center text-sm text-[#123D2B]/85">
              {footer}
            </div>
            <p className="mt-8 text-center text-[10px] font-medium tracking-[1.5px] text-[#123D2B]/65">
              GRIDPILOT AI · EV CHARGING OPTIMIZATION
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
