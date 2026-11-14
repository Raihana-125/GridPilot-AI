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

export async function POST(request: NextRequest, { params }: RouteContext) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ detail: "Invalid request origin." }, { status: 403 });
  }

  const { project_id } = await params;
  if (!validProjectId(project_id)) {
    return NextResponse.json({ detail: "A valid Project ID is required." }, { status: 400 });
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
      { detail: "Authentication required. Please sign in first." },
      { status: 401 }
    );
  }

  const incomingForm = await request.formData().catch(() => null);
  const file = incomingForm?.get("file");

  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
    return NextResponse.json({ detail: "Please upload a CSV file." }, { status: 400 });
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    return NextResponse.json({ detail: "Please upload a CSV file." }, { status: 400 });
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ detail: "CSV file must be smaller than 5 MB." }, { status: 413 });
  }

  try {
    const outgoingForm = new FormData();
    outgoingForm.append("file", file, file.name);

    const upstream = await fetch(
      `${backend}/api/projects/${project_id}/sessions/import-csv`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: outgoingForm,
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
      { detail: "Unable to connect to backend. Check the API URL and server status." },
      { status: 502 }
    );
  }
}
