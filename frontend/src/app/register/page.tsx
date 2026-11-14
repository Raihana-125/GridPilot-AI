"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLayout from "@/components/auth/AuthLayout";

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);


  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!/^[A-Za-z0-9_]{3,30}$/.test(username.trim())) {
      setError("Username must contain 3–30 letters, numbers or underscores.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError("Password must contain between 8 and 128 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = data?.detail;
        const message =
          typeof detail === "string"
            ? detail
            : Array.isArray(detail)
              ? detail.map((item: { msg?: string }) => item.msg || "Invalid input").join(" ")
              : "Unable to create account. Please try again.";

        setError(message);
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setNotice("Account created successfully! Please sign in.");
    } catch {
      setError("Unable to connect to authentication service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }
  return (
    <AuthLayout
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            Sign in
          </Link>
        </>
      }
    >
      <div>
        <span className="text-[10px] font-bold tracking-[2.5px] text-emerald-400">
          GET STARTED
        </span>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
          Create your account
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          Set up your GridPilot AI workspace and get started.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">

        <div>
          <label htmlFor="username" className="text-xs font-semibold text-slate-300">
            Username
          </label>

          <input
            id="username"
            type="text"
            autoComplete="username"
            required
            minLength={3}
            maxLength={30}
            placeholder="your_username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="email" className="text-xs font-semibold text-slate-300">
            Email Address
          </label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            maxLength={255}
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className="text-xs font-semibold text-slate-300">
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClass} pr-16`}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-emerald-400"
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="confirmPassword" className="text-xs font-semibold text-slate-300">
            Confirm Password
          </label>

          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              required
              maxLength={128}
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={`${inputClass} pr-16`}
            />

            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-emerald-400"
            >
              {showConfirm ? "HIDE" : "SHOW"}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs leading-5 text-red-300">
            {error}
          </p>
        )}

        {notice && (
          <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs leading-5 text-emerald-300">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-4 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-[#101714]"
        >
          {isSubmitting ? "Creating Account..." : "Create Account"}
          <span aria-hidden="true">→</span>
        </button>

      </form>
    </AuthLayout>
  );
}
