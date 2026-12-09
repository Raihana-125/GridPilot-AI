import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

type Context = {
  params: Promise<{
    project_id: string;
    session_id: string;
  }>;
};

function validId(value: string): boolean {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

async function forward(
  projectId: string,
  sessionId: string,
  method: "GET" | "PATCH" | "DELETE",
  body?: unknown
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
    const upstream = await fetch(
      `${backend}/api/projects/${projectId}/sessions/${sessionId}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        },
        ...(body !== undefined
          ? { body: JSON.stringify(body) }
          : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
      }
    );

    const data = await upstream.json().catch(() => null);
    const response = NextResponse.json(
      data ?? { detail: "Invalid backend response." },
      { status: upstream.status }
    );

    if (upstream.status === 401) clearAuthCookie(response);
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Unable to connect to backend." },
      { status: 502 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: Context
) {
  const { project_id, session_id } = await params;

  if (!validId(project_id) || !validId(session_id)) {
    return NextResponse.json(
      { detail: "Invalid Project ID or Session ID." },
      { status: 400 }
    );
  }

  return forward(project_id, session_id, "GET");
}

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const { project_id, session_id } = await params;

  if (!validId(project_id) || !validId(session_id)) {
    return NextResponse.json(
      { detail: "Invalid Project ID or Session ID." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { detail: "Invalid session data." },
      { status: 400 }
    );
  }

  return forward(project_id, session_id, "PATCH", body);
}

export async function DELETE(
  request: NextRequest,
  { params }: Context
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const { project_id, session_id } = await params;

  if (!validId(project_id) || !validId(session_id)) {
    return NextResponse.json(
      { detail: "Invalid Project ID or Session ID." },
      { status: 400 }
    );
  }

  return forward(project_id, session_id, "DELETE");
}
