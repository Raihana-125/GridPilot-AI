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
  "rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

export default function ProfileManager() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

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

  async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!profile) {
      setPasswordError("Sign in and connect the backend before changing your password.");
      return;
    }

    if (newPassword.length < 8 || newPassword.length > 128) {
      setPasswordError("New password must be between 8 and 128 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordError("New password must be different from the current password.");
      return;
    }

    setChangingPassword(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Unable to change your password."));
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Password changed successfully.");
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : "Unable to change your password."
      );
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[2px] text-emerald-400">
          Pages / Profile
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white">Profile & Security</h1>
        <p className="mt-2 text-sm text-slate-400">
          View and update the account information stored by the GridPilot AI backend.
        </p>
      </div>

      {loading && (
        <div className="rounded-2xl border border-white/10 bg-[#151C19] p-6 text-sm text-slate-400">
          Loading profile...
        </div>
      )}

      {!loading && !profile && (
        <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.05] p-5">
          <p className="text-sm font-semibold text-amber-300">Preview Mode — profile details are not loaded.</p>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            {profileError || "Sign in and connect the backend to view or update real account information."}
          </p>
          <button type="button" onClick={() => { setLoading(true); setProfileError(""); setRetryCount((count) => count + 1); } } className={`${buttonClass} mt-4`}>
            Retry Connection
          </button>
        </div>
      )}

      {(profile || !loading) && (
        <>
          <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">Account Information</h2>
                <p className="mt-1 text-xs text-slate-500">Your current backend account details.</p>
              </div>
              {profile ? (
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${profile.is_active ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-300"}`}>
                  {profile.is_active ? "Active account" : "Inactive account"}
                </span>
              ) : (
                <span className="rounded-full bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
                  Preview only
                </span>
              )}
            </div>

            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">User ID</p>
                <p className="mt-2 font-mono text-sm text-white">{profile ? profile.id : "Not loaded"}</p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#0D1310] p-4 sm:col-span-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Account Status</p>
                <p className="mt-2 text-sm text-white">{profile ? (profile.is_active ? "Enabled" : "Disabled") : "Sign-in required"}</p>
              </div>
            </div>

            <form onSubmit={handleProfileUpdate} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-300">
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
                <label className="block text-xs font-semibold text-slate-300">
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

              {profileError && <p role="alert" className="text-xs text-red-300">{profileError}</p>}
              {profileSuccess && <p role="status" className="text-xs text-emerald-400">{profileSuccess}</p>}

              <button type="submit" disabled={savingProfile || !profile} className={buttonClass}>
                {savingProfile ? "Saving Changes..." : "Save Profile Changes"}
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-white/[0.07] bg-[#151C19] p-6">
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-white">Change Password</h2>
              <p className="mt-1 text-xs text-slate-500">
                Confirm your current password before setting a new one.
              </p>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-300 sm:col-span-2">
                  Current Password
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    className={inputClass}
                    autoComplete="current-password"
                    maxLength={128}
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-300">
                  New Password
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className={inputClass}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-300">
                  Confirm New Password
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className={inputClass}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </label>
              </div>

              {passwordError && <p role="alert" className="text-xs text-red-300">{passwordError}</p>}
              {passwordSuccess && <p role="status" className="text-xs text-emerald-400">{passwordSuccess}</p>}

              <button type="submit" disabled={changingPassword || !profile} className={buttonClass}>
                {changingPassword ? "Changing Password..." : "Change Password"}
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
