"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type UserProfile = {
  id: number;
  username: string;
  email: string;
  is_active: boolean;
};

function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "detail" in payload) {
    const detail = (payload as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          item && typeof item === "object" && "msg" in item
            ? String((item as { msg?: unknown }).msg || "Invalid input")
            : "Invalid input"
        )
        .join(" ");
    }
  }
  return fallback;
}

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

const buttonClass =
  "inline-flex items-center justify-center rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

export default function ProfileManager() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (response) => {
        const data: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            getErrorMessage(data, "Unable to load your profile. Please sign in.")
          );
        }

        const user = data as UserProfile;

        if (
          typeof user?.id !== "number" ||
          typeof user?.username !== "string" ||
          typeof user?.email !== "string"
        ) {
          throw new Error("The backend returned an invalid profile.");
        }

        return user;
      })
      .then((user) => {
        if (!active) return;
        setProfile(user);
        setUsername(user.username);
        setEmail(user.email);
      })
      .catch((error) => {
        if (!active) return;
        setProfileError(
          error instanceof Error ? error.message : "Unable to load your profile."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  async function handleProfileUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    if (!profile) {
      setProfileError("Sign in and connect the backend before saving profile changes.");
      return;
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!/^[A-Za-z0-9_]{3,30}$/.test(cleanUsername)) {
      setProfileError(
        "Username must be 3–30 characters and contain only letters, numbers and underscores."
      );
      return;
    }

    setSavingProfile(true);
    try {
      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: cleanUsername, email: cleanEmail }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Unable to update your profile."));
      }

      const updated = data as UserProfile;
      setProfile(updated);
      setUsername(updated.username);
      setEmail(updated.email);
      setProfileSuccess("Your profile has been updated successfully.");
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : "Unable to update your profile."
      );
    } finally {
      setSavingProfile(false);
    }
  }


  return (
    <div className="mx-auto w-full max-w-[870px] space-y-5">
      <div className="pb-1">
        <p className="text-xs font-bold uppercase tracking-[2px] text-emerald-400">
          Page / Profile
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-[32px]">
          Profile &amp; Security
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          View and update the account information stored by the GridPilot AI backend.
        </p>
      </div>

      {loading && (
        <section className="rounded-2xl border border-white/10 bg-[#151C19] p-6 text-sm text-slate-400 shadow-[0_16px_50px_rgba(0,0,0,0.12)]">
          <div className="h-5 w-44 animate-pulse rounded bg-white/10" />
          <div className="mt-5 h-20 animate-pulse rounded-xl bg-white/[0.04]" />
          <p className="mt-4">Loading account information...</p>
        </section>
      )}

      {!loading && !profile && (
        <section className="rounded-2xl border border-amber-400/20 bg-[#151C19] p-6">
          <p className="text-sm font-semibold text-amber-300">Account information unavailable</p>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {profileError || "Connect to the backend to view your account information."}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setProfileError("");
              setRetryCount((count) => count + 1);
            }}
            className={`${buttonClass} mt-5`}
          >
            Retry Connection
          </button>
        </section>
      )}

      {profile && (
        <>
          <section className="rounded-2xl border border-white/[0.08] bg-[#151C19] p-5 shadow-[0_18px_55px_rgba(0,0,0,0.12)] sm:p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Account Information
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Your current backend account details.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  profile.is_active
                    ? "bg-emerald-500/10 text-emerald-300"
                    : "bg-red-500/10 text-red-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    profile.is_active ? "bg-emerald-400" : "bg-red-400"
                  }`}
                />
                {profile.is_active ? "Active account" : "Inactive account"}
              </span>
            </div>

            <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
              <div className="rounded-xl border border-white/[0.08] bg-[#0D1310] px-4 py-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  User ID
                </p>
                <p className="mt-2 font-mono text-base text-white">{profile.id}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0D1310] px-4 py-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Account Status
                </p>
                <p className="mt-2 text-base text-white">
                  {profile.is_active ? "Enabled" : "Disabled"}
                </p>
              </div>
            </div>

            <form onSubmit={handleProfileUpdate} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                <label className="block text-sm font-medium text-slate-300">
                  Username
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    className={inputClass}
                    minLength={3}
                    maxLength={30}
                    autoComplete="username"
                    required
                  />
                </label>
                <label className="block text-sm font-medium text-slate-300">
                  Email Address
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={inputClass}
                    maxLength={255}
                    autoComplete="email"
                    required
                  />
                </label>
              </div>

              {profileError && (
                <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/[0.06] px-3 py-2 text-xs text-red-300">
                  {profileError}
                </p>
              )}
              {profileSuccess && (
                <p role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-xs text-emerald-300">
                  {profileSuccess}
                </p>
              )}

              <button type="submit" disabled={savingProfile} className={buttonClass}>
                {savingProfile ? "Saving Changes..." : "Save Profile Changes"}
              </button>
            </form>
          </section>

        </>
      )}
    </div>
  );
}
