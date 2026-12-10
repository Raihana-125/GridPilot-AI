import { NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
} from "@/lib/server/auth-backend";

export async function GET() {
  const backend = getBackendBaseUrl();
  const token = await getAuthToken();

  if (!backend) {
    return NextResponse.json({ detail: "Backend API is not configured." }, { status: 503 });
  }
  if (!token) {
    return NextResponse.json({ detail: "Authentication required. Please sign in." }, { status: 401 });
  }

  try {
    const upstream = await fetch(`${backend}/api/dashboard/summary`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
    });
    const data = await upstream.json().catch(() => null);
    const response = NextResponse.json(data ?? { detail: "Invalid backend response." }, {
      status: upstream.status,
    });
    if (upstream.status === 401) clearAuthCookie(response);
    return response;
  } catch {
    return NextResponse.json({ detail: "Unable to connect to backend." }, { status: 502 });
  }
}
