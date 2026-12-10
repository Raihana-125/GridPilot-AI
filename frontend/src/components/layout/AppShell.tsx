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
      <main className="flex min-h-screen items-center justify-center bg-[#F7F0DC] text-[#183B2D]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[#245C43]/20 border-t-[#C66A4A]" />
          <p className="mt-5 text-sm font-medium text-[#315642]">
            Verifying your session...
          </p>
          <p className="mt-2 text-xs text-[#52685A]">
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
      <main className="flex min-h-screen items-center justify-center bg-[#F7F0DC] px-5 text-[#183B2D]">
        <div className="w-full max-w-md rounded-2xl border border-[#245C43]/15 bg-[#EDE4CE] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/10 text-amber-400 text-2xl">
            !
          </div>

          <h1 className="mt-5 text-xl font-bold">
            Authentication Unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#3F5A49]">
            {authError}
          </p>

          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mt-7 w-full rounded-xl bg-[#174B35] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#245C43]"
          >
            Retry Connection
          </button>

          <button
            type="button"
            onClick={() => router.replace("/login")}
            className="mt-4 text-xs font-semibold text-[#3F5A49] hover:text-[#174B35]"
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
    <div className="min-h-screen bg-[#F7F0DC] text-[#183B2D]">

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

          <header className={`${pathname === "/dashboard" ? "flex h-[60px] lg:hidden" : "sticky top-0 flex h-[76px]"} z-30 shrink-0 items-center justify-between border-b border-[#245C43]/15 bg-[#FFF9E9] px-4 sm:px-6 lg:px-8`}>

            <div className="flex items-center gap-3">

              <button
                type="button"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-[#3F5A49] hover:bg-[#123D2B]/[0.05] lg:hidden"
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
                <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-[#52685A]">
                  GridPilot AI / Workspace
                </p>

                <h2 className="mt-1 text-lg font-bold text-[#183B2D]">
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
                  


                </>
              )}

              </div>
            )}
          </header>

          <main className="w-full flex-1 bg-[#F7F0DC] p-4 sm:p-6 lg:p-8">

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

          <footer className="border-t border-[#245C43]/15 bg-[#FFF9E9] px-6 py-4">

            <div className="flex flex-wrap justify-between gap-2 text-[11px] text-[#52685A]">
              <p>© 2026 GridPilot AI</p>
              <p>EV Charging Optimization Platform</p>
            </div>

          </footer>

        </div>
      </div>
    </div>
  );
}
