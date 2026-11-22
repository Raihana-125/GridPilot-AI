import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

type RouteContext = {
  params: Promise<{ project_id: string }>;
};

function validProjectId(value: string): boolean {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

async function forwardSessionRequest(
  projectId: string,
  method: "GET" | "POST",
  body?: unknown
) {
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
      { detail: "Authentication required. Please sign in first." },
      { status: 401 }
    );
  }

  try {
    const upstream = await fetch(`${backend}/api/projects/${projectId}/sessions`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
    });

    const data = await upstream.json().catch(() => null);
    const response = NextResponse.json(
      data ?? { detail: "Invalid backend response." },
      { status: upstream.status }
    );

    if (upstream.status === 401) clearAuthCookie(response);
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to backend. Check the API URL and server status." },
      { status: 502 }
    );
  }
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { project_id } = await params;
  if (!validProjectId(project_id)) {
    return NextResponse.json({ detail: "A valid Project ID is required." }, { status: 400 });
  }
  return forwardSessionRequest(project_id, "GET");
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }

  const { project_id } = await params;
  if (!validProjectId(project_id)) {
    return NextResponse.json({ detail: "A valid Project ID is required." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ detail: "Invalid EV session data." }, { status: 400 });
  }

  return forwardSessionRequest(project_id, "POST", body);
}
