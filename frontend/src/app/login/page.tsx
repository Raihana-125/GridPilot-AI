
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLayout from "@/components/auth/AuthLayout";

const inputClass =
  "mt-2 w-full rounded-xl border border-white/10 bg-[#0B110E] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password || password.length > 128) {
      setError("Please enter a valid password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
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
              ? detail
                  .map(
                    (item: { msg?: string }) =>
                      item.msg || "Invalid input"
                  )
                  .join(" ")
              : "Unable to sign in. Please try again.";

        setError(message);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(
        "Unable to connect to authentication service. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      footer={
        <>
          New to GridPilot AI?{" "}
          <Link
            href="/register"
            className="font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            Create an account
          </Link>
        </>
      }
    >
      <div>
        <span className="text-[10px] font-bold tracking-[2.5px] text-emerald-400">
          WELCOME BACK
        </span>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
          Sign in to your workspace
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          Enter your account details to access your GridPilot AI workspace.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">

        {/* EMAIL ADDRESS */}
        <div>
          <label
            htmlFor="email"
            className="text-xs font-semibold text-slate-300"
          >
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

        {/* PASSWORD */}
        <div>
          <label
            htmlFor="password"
            className="text-xs font-semibold text-slate-300"
          >
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              maxLength={128}
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClass} pr-16`}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 transition hover:text-emerald-400"
              aria-label={
                showPassword ? "Hide password" : "Show password"
              }
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-300"
          >
            {error}
          </p>
        )}

        {/* LOGIN BUTTON */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-4 text-sm font-bold text-[#06130D] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-[#101714]"
        >
          {isSubmitting ? "Signing In..." : "Sign In"}
          <span aria-hidden="true">→</span>
        </button>

      </form>

      {/* FOOTER BRANDING */}
      <div className="mt-7 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/[0.08]" />

        <span className="text-[10px] tracking-wider text-slate-600">
          GRIDPILOT AI
        </span>

        <div className="h-px flex-1 bg-white/[0.08]" />
      </div>
    </AuthLayout>
  );
}
