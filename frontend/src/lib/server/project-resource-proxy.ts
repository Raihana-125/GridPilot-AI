import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

type ProjectParams = { project_id: string };
type Resource = "site-configurations" | "tariffs";
type Method = "GET" | "POST" | "PATCH" | "DELETE";

function validId(value: string): boolean {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

export async function proxyProjectResource<P extends ProjectParams>(
  request: NextRequest,
  paramsPromise: Promise<P>,
  resource: Resource,
  method: Method,
  getItemId?: (params: P) => string
): Promise<NextResponse> {
  const params = await paramsPromise;
  const projectId = params.project_id;
  const itemId = getItemId?.(params);

  if (!validId(projectId) || (itemId !== undefined && !validId(itemId))) {
    return NextResponse.json(
      { detail: "Invalid project or resource ID." },
      { status: 400 }
    );
  }

  if (method !== "GET" && !isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const backend = getBackendBaseUrl();

  if (!backend) {
    return NextResponse.json(
      { detail: "Backend API is not configured." },
      { status: 503 }
    );
  }

  const token = await getAuthToken();

  if (!token) {
    return NextResponse.json(
      { detail: "Authentication required. Please sign in." },
      { status: 401 }
    );
  }

  let body: unknown = undefined;

  if (method === "POST" || method === "PATCH") {
    body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { detail: "Invalid request data." },
        { status: 400 }
      );
    }
  }

  const endpoint =
    `${backend}/api/projects/${projectId}/${resource}` +
    (itemId !== undefined ? `/${itemId}` : "");

  try {
    const upstream = await fetch(endpoint, {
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
    });

    if (upstream.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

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
