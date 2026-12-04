import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

async function forwardProjectsRequest(
  method: "GET" | "POST",
  body?: { project_name: string }
) {
  const backend = getBackendBaseUrl();
  const token = await getAuthToken();

  if (!backend) {
    return NextResponse.json(
      { detail: "Backend API is not configured." },
      { status: 503 }
    );
  }

  if (!token) {
    return NextResponse.json(
      { detail: "Authentication required. Please sign in." },
      { status: 401 }
    );
  }

  try {
    const upstream = await fetch(`${backend}/api/projects/`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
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

export async function GET() {
  return forwardProjectsRequest("GET");
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const body: unknown = await request.json().catch(() => null);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { detail: "Invalid project data." },
      { status: 400 }
    );
  }

  const name = (body as Record<string, unknown>).project_name;

  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 150
  ) {
    return NextResponse.json(
      { detail: "Project name must contain 2 to 150 characters." },
      { status: 400 }
    );
  }

  return forwardProjectsRequest("POST", {
    project_name: name.trim(),
  });
}
