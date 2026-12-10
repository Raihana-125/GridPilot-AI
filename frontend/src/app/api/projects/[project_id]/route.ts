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

function validProjectId(value: string) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

async function forwardProjectRequest(
  projectId: string,
  method: "GET" | "PATCH" | "DELETE",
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
      { detail: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const upstream = await fetch(
      `${backend}/api/projects/${projectId}`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(BACKEND_REQUEST_TIMEOUT_MS),
      }
    );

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

export async function GET(
  _request: NextRequest,
  { params }: RouteContext
) {
  const { project_id } = await params;

  if (!validProjectId(project_id)) {
    return NextResponse.json(
      { detail: "A valid Project ID is required." },
      { status: 400 }
    );
  }

  return forwardProjectRequest(project_id, "GET");
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const { project_id } = await params;

  if (!validProjectId(project_id)) {
    return NextResponse.json(
      { detail: "A valid Project ID is required." },
      { status: 400 }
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

  return forwardProjectRequest(project_id, "PATCH", {
    project_name: name.trim(),
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const { project_id } = await params;

  if (!validProjectId(project_id)) {
    return NextResponse.json(
      { detail: "A valid Project ID is required." },
      { status: 400 }
    );
  }

  return forwardProjectRequest(project_id, "DELETE");
}
