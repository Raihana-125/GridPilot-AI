import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

type AlgorithmParams = {
  project_id: string;
  path: string[];
};

type HttpMethod = "GET" | "POST" | "DELETE";

const ALGORITHM_TIMEOUT_MS = 120_000;
const VALID_ALLOCATION_TYPES = new Set([
  "optimized",
  "fcfs",
  "equal_share",
]);

function validId(value: string): boolean {
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

function allowedRoute(path: string[], method: HttpMethod): boolean {
  if (path.length === 1 && path[0] === "forecast") {
    return method === "POST";
  }

  if (
    path.length === 2 &&
    path[0] === "forecast" &&
    validId(path[1])
  ) {
    return method === "GET";
  }

  if (path.length === 1 && path[0] === "optimize") {
    return method === "POST";
  }

  if (path.length === 1 && path[0] === "schedule-runs") {
    return method === "GET" || method === "POST";
  }

  if (
    path.length === 2 &&
    path[0] === "schedule-runs" &&
    validId(path[1])
  ) {
    return method === "GET" || method === "DELETE";
  }

  if (
    path.length === 3 &&
    path[0] === "schedule-runs" &&
    validId(path[1]) &&
    ["status", "allocations", "evaluation", "comparison"].includes(path[2])
  ) {
    return method === "GET";
  }

  if (
    path.length === 4 &&
    path[0] === "schedule-runs" &&
    validId(path[1]) &&
    path[2] === "export" &&
    path[3] === "csv"
  ) {
    return method === "GET";
  }

  return false;
}

function buildQuery(request: NextRequest, path: string[]): string {
  const query = new URLSearchParams();

  if (path.length === 1 && path[0] === "schedule-runs") {
    for (const key of ["skip", "limit"]) {
      const value = request.nextUrl.searchParams.get(key);
      if (value !== null && /^\d+$/.test(value)) query.set(key, value);
    }
  }

  if (
    path.length === 3 &&
    path[0] === "schedule-runs" &&
    path[2] === "allocations"
  ) {
    const allocationType = request.nextUrl.searchParams.get("allocation_type");
    if (allocationType && VALID_ALLOCATION_TYPES.has(allocationType)) {
      query.set("allocation_type", allocationType);
    } else if (allocationType) {
      query.set("invalid_allocation_type", allocationType);
    }
  }

  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
}

export async function proxyAlgorithmRequest(
  request: NextRequest,
  paramsPromise: Promise<AlgorithmParams>,
  method: HttpMethod,
): Promise<NextResponse> {
  const { project_id: projectId, path } = await paramsPromise;

  if (!validId(projectId) || !Array.isArray(path) || !allowedRoute(path, method)) {
    return NextResponse.json(
      { detail: "Unsupported algorithm API operation." },
      { status: 404 },
    );
  }

  if (method !== "GET" && !isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 },
    );
  }

  if (
    path.length === 3 &&
    path[0] === "schedule-runs" &&
    path[2] === "allocations"
  ) {
    const allocationType = request.nextUrl.searchParams.get("allocation_type");
    if (allocationType && !VALID_ALLOCATION_TYPES.has(allocationType)) {
      return NextResponse.json(
        { detail: "allocation_type must be optimized, fcfs, or equal_share." },
        { status: 400 },
      );
    }
  }

  const backend = getBackendBaseUrl();
  if (!backend) {
    return NextResponse.json(
      { detail: "Backend API is not configured. Set BACKEND_API_URL in frontend/.env.local." },
      { status: 503 },
    );
  }

  const token = await getAuthToken();
  if (!token) {
    return NextResponse.json(
      { detail: "Authentication required. Please sign in." },
      { status: 401 },
    );
  }

  let body: Record<string, unknown> | undefined;

  if (method === "POST") {
    const parsed: unknown = await request.json().catch(() => null);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { detail: "A valid JSON request body is required." },
        { status: 400 },
      );
    }

    body = parsed as Record<string, unknown>;

    if (path[0] === "forecast") {
      const horizon = body.forecast_horizon;
      if (
        body.model_name !== undefined &&
        typeof body.model_name !== "string"
      ) {
        return NextResponse.json(
          { detail: "model_name must be a string." },
          { status: 400 },
        );
      }
      if (
        horizon !== undefined &&
        (!Number.isInteger(horizon) || Number(horizon) < 1 || Number(horizon) > 168)
      ) {
        return NextResponse.json(
          { detail: "forecast_horizon must be an integer between 1 and 168." },
          { status: 400 },
        );
      }
    }

    if (
      (path[0] === "optimize" || path[0] === "schedule-runs") &&
      body.run_name !== undefined &&
      body.run_name !== null &&
      (typeof body.run_name !== "string" || body.run_name.length > 150)
    ) {
      return NextResponse.json(
        { detail: "run_name must be 150 characters or fewer." },
        { status: 400 },
      );
    }
  }

  const endpointPath = path.map(encodeURIComponent).join("/");
  const query = method === "GET" ? buildQuery(request, path) : "";
  const url = `${backend}/api/projects/${projectId}/${endpointPath}${query}`;

  try {
    const upstream = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(ALGORITHM_TIMEOUT_MS),
    });

    const contentType = upstream.headers.get("content-type") ?? "";

    if (upstream.ok && contentType.includes("text/csv")) {
      const response = new NextResponse(await upstream.arrayBuffer(), {
        status: upstream.status,
        headers: {
          "Content-Type": contentType,
          "Content-Disposition":
            upstream.headers.get("content-disposition") ??
            `attachment; filename="gridpilot-schedule-${projectId}.csv"`,
          "Cache-Control": "no-store",
        },
      });
      return response;
    }

    const data = await upstream.json().catch(() => null);
    const response = NextResponse.json(
      data ?? { detail: "Invalid backend response." },
      { status: upstream.status },
    );

    if (upstream.status === 401) clearAuthCookie(response);
    return response;
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return NextResponse.json(
      {
        detail: timedOut
          ? "The algorithm operation timed out. Check the schedule run status and try again if needed."
          : "Unable to connect to the algorithm service. Check that the backend is running.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}
