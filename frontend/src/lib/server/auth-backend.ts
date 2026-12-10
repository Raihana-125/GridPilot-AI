import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "gridpilot_access_token";
export const TOKEN_MAX_AGE = 30 * 60;
export const BACKEND_REQUEST_TIMEOUT_MS = 15_000;

/**
 * BACKEND_API_URL must point to the FastAPI service root, for example:
 * http://127.0.0.1:8000 or https://api.example.com
 *
 * A trailing /api is accepted and normalized to the service root because
 * this frontend proxy appends /api/auth/... itself.
 */
export function getBackendBaseUrl(): string | null {
  const value = process.env.BACKEND_API_URL?.trim();

  if (!value) return null;

  try {
    const url = new URL(value);

    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.username || url.password || url.search || url.hash) return null;

    if (
      process.env.NODE_ENV === "production" &&
      url.protocol !== "https:"
    ) {
      return null;
    }

    let pathname = url.pathname.replace(/\/+$/, "");
    if (pathname.endsWith("/api")) {
      pathname = pathname.slice(0, -4);
    }

    return `${url.origin}${pathname}`;
  } catch {
    return null;
  }
}

export async function getAuthToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(AUTH_COOKIE_NAME)?.value ?? null;
}


export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");

  if (!origin) return false;

  try {
    const originUrl = new URL(origin);

    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      .trim();

    const host =
      forwardedHost || request.headers.get("host");

    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      .trim();

    const protocol =
      forwardedProto || request.nextUrl.protocol.replace(":", "");

    if (!host) return false;

    return (
      originUrl.host.toLowerCase() === host.toLowerCase() &&
      originUrl.protocol === `${protocol}:`
    );
  } catch {
    return false;
  }
}


export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: TOKEN_MAX_AGE,
  };
}

export function clearAuthCookie(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    ...authCookieOptions(),
    maxAge: 0,
  });
}
