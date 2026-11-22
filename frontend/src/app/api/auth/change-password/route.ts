import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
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
  const token = await getAuthToken();

  if (!backend) {
    return NextResponse.json(
      { detail: "Backend API is not configured. Set BACKEND_API_URL in frontend/.env.local." },
      { status: 503 }
    );
  }

  if (!token) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);

  if (
    !body ||
    typeof body.current_password !== "string" ||
    typeof body.new_password !== "string" ||
    body.current_password.length < 1 ||
    body.new_password.length < 8 ||
    body.new_password.length > 128
  ) {
    return NextResponse.json(
      { detail: "A current password and a new password of at least 8 characters are required." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(`${backend}/api/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
    });

    const data = await upstream.json().catch(() => null);
    const response = NextResponse.json(
      data ?? { detail: "Invalid backend response." },
      { status: upstream.status }
    );

    if (upstream.status === 401) {
      clearAuthCookie(response);
    }

    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to backend." },
      { status: 502 }
    );
  }
}
