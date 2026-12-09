"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import Sidebar from "./Sidebar";

const PREVIEW_MODE = false;

const pageTitles: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Projects",
  profile: "Profile & Security",
  "ev-sessions": "EV Sessions",
  "site-configuration": "Site Configuration",
  optimization: "Forecasting & Optimization",
};

type AuthUser = {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
};

type AuthStatus =
  | "checking"
  | "authenticated"
  | "unauthenticated"
  | "unavailable";

export default function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authStatus, setAuthStatus] =
    useState<AuthStatus>(PREVIEW_MODE ? "authenticated" : "checking");

  const [user, setUser] = useState<AuthUser | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [authError, setAuthError] = useState("");

  const pathname = usePathname();
  const router = useRouter();

  const isAuthPage =
    pathname === "/login" || pathname === "/register";

  // Verify the user's authentication session.
  useEffect(() => {
    if (isAuthPage || PREVIEW_MODE) return;

    const controller = new AbortController();

    async function verifySession() {
      setAuthStatus("checking");
      setAuthError("");

      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json().catch(() => null);

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          setUser(null);
          setAuthStatus("unauthenticated");
          router.replace("/login");
          router.refresh();
          return;
        }

        if (!response.ok) {
          setUser(null);
          setAuthStatus("unavailable");
          setAuthError(
            typeof data?.detail === "string"
              ? data.detail
              : "Authentication service is unavailable."
          );
          return;
        }

        if (
          typeof data?.id !== "number" ||
          typeof data?.username !== "string" ||
          typeof data?.email !== "string" ||
          data?.is_active !== true
        ) {
          setUser(null);
          setAuthStatus("unavailable");
          setAuthError("Invalid user profile response.");
          return;
        }

        setUser(data);
        setAuthStatus("authenticated");
      } catch {
        if (controller.signal.aborted) return;

        setUser(null);
        setAuthStatus("unavailable");
        setAuthError(
          "Unable to connect to authentication service."
        );
      }
    }

    verifySession();

    return () => controller.abort();
  }, [pathname, router, retryKey, isAuthPage]);

  // Sign out and clear the HttpOnly authentication cookie.
  async function handleLogout() {
    setIsLoggingOut(true);
    setAuthError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Logout request failed.");
      }

      setUser(null);
      router.replace("/login");
      router.refresh();
    } catch {
      setAuthError("Unable to log out. Please try again.");
      setIsLoggingOut(false);
    }
  }

  // Authentication pages use their standalone layout.
  if (isAuthPage) {
    return <>{children}</>;
  }

  // Session verification loading screen.
  if (authStatus === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0F0E] text-slate-100">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-emerald-500/20 border-t-emerald-400" />
          <p className="mt-5 text-sm font-medium text-slate-300">
            Verifying your session...
          </p>
          <p className="mt-2 text-xs text-slate-500">
            GridPilot AI Security
          </p>
        </div>
      </main>
    );
  }

  // Never display protected dashboard content without authentication.
  if (authStatus === "unauthenticated") {
    return null;
  }

  // Backend unavailable or API configuration missing.
  if (authStatus === "unavailable") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B0F0E] px-5 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#151C19] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/10 text-amber-400 text-2xl">
            !
          </div>

          <h1 className="mt-5 text-xl font-bold">
            Authentication Unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            {authError}
          </p>

          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mt-7 w-full rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400"
          >
            Retry Connection
          </button>

          <button
            type="button"
            onClick={() => router.replace("/login")}
            className="mt-4 text-xs font-semibold text-slate-400 hover:text-emerald-400"
          >
            Back to Login
          </button>
        </div>
      </main>
    );
  }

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

        <Sidebar
          mobileOpen={mobileOpen}
          onNavigate={() => setMobileOpen(false)}
          username={user?.username || "GridPilot User"}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />

        <div className="flex min-w-0 flex-1 flex-col">

          <header className="sticky top-0 z-30 flex h-[76px] shrink-0 items-center justify-between border-b border-white/10 bg-[#101714] px-4 sm:px-6 lg:px-8">

            <div className="flex items-center gap-3">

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

            {pathname !== "/profile" && (
              <div className="flex items-center gap-3">

              {PREVIEW_MODE ? (
                <span className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300">
                  Preview Mode
                </span>
              ) : (
                <>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-semibold text-slate-200">
                      {user?.username}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      {user?.email}
                    </p>
                  </div>

                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-sm font-bold text-[#06130D]">
                    {user?.username.slice(0, 2).toUpperCase() || "GP"}
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-red-400/30 hover:text-red-400 disabled:opacity-50"
                  >
                    {isLoggingOut ? "Signing out..." : "Logout"}
                  </button>
                </>
              )}

              </div>
            )}
          </header>

          <main className="w-full flex-1 bg-[#0B0F0E] p-4 sm:p-6 lg:p-8">

            {authError && (
              <p
                role="alert"
                className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-300"
              >
                {authError}
              </p>
            )}

            {children}

          </main>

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
