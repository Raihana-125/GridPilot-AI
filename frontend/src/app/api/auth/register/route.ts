import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

export async function POST(request: NextRequest) {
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
    typeof body.username !== "string" ||
    typeof body.email !== "string" ||
    typeof body.password !== "string"
  ) {
    return NextResponse.json(
      { detail: "Username, email and password are required." },
      { status: 400 }
    );
  }

  const username = body.username.trim();
  const email = body.email.trim().toLowerCase();
  const password = body.password;

  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
    return NextResponse.json(
      { detail: "Username must contain 3–30 letters, numbers or underscores." },
      { status: 400 }
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { detail: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (password.length < 8 || password.length > 128) {
    return NextResponse.json(
      { detail: "Password must contain between 8 and 128 characters." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(`${backend}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
    });

    const data = await upstream.json().catch(() => null);

    if (!data) {
      return NextResponse.json(
        { detail: "The backend returned an invalid registration response." },
        { status: upstream.ok ? 502 : upstream.status }
      );
    }

    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to backend. Check the API URL and server status." },
      { status: 502 }
    );
  }
}
