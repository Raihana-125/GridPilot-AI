import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  authCookieOptions,
  BACKEND_REQUEST_TIMEOUT_MS,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

export async function POST(request: NextRequest) {
  // Login sets an authentication cookie, so reject cross-origin submissions.
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const backend = getBackendBaseUrl();

  if (!backend) {
    return NextResponse.json(
      { detail: "Backend API is not configured. Set BACKEND_API_URL in frontend/.env.local." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string"
  ) {
    return NextResponse.json(
      { detail: "Valid email and password are required." },
      { status: 400 }
    );
  }

  const email = body.email.trim().toLowerCase();
  const password = body.password;

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 1 ||
    password.length > 128
  ) {
    return NextResponse.json(
      { detail: "Please provide a valid email address and password." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(`${backend}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
    });

    const data = await upstream.json().catch(() => null);

    if (!upstream.ok) {
      return NextResponse.json(
        data ?? { detail: "Login failed. The backend returned an invalid response." },
        { status: upstream.status }
      );
    }

    if (
      !data ||
      typeof data.access_token !== "string" ||
      !data.access_token ||
      !data.user ||
      typeof data.user !== "object" ||
      typeof data.user.id !== "number" ||
      typeof data.user.username !== "string" ||
      typeof data.user.email !== "string" ||
      data.user.is_active !== true
    ) {
      return NextResponse.json(
        { detail: "Invalid authentication response from backend." },
        { status: 502 }
      );
    }

    const response = NextResponse.json({ user: data.user });

    response.cookies.set(
      AUTH_COOKIE_NAME,
      data.access_token,
      authCookieOptions()
    );

    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to backend. Check the API URL and server status." },
      { status: 502 }
    );
  }
}
