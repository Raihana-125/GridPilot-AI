import { NextRequest, NextResponse } from "next/server";
import {
  BACKEND_REQUEST_TIMEOUT_MS,
  clearAuthCookie,
  getAuthToken,
  getBackendBaseUrl,
  isSameOrigin,
} from "@/lib/server/auth-backend";

type Context = {
  params: Promise<{ project_id: string }>;
};

export async function POST(
  request: NextRequest,
  { params }: Context
) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const { project_id } = await params;
  const id = Number(project_id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json(
      { detail: "A valid Project ID is required." },
      { status: 400 }
    );
  }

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

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");

  if (!file || typeof file === "string") {
    return NextResponse.json(
      { detail: "Please upload a CSV file." },
      { status: 400 }
    );
  }

  if (!file.name.toLowerCase().endsWith(".csv")) {
    return NextResponse.json(
      { detail: "Please upload a CSV file." },
      { status: 400 }
    );
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json(
      { detail: "CSV file must be smaller than 5 MB." },
      { status: 413 }
    );
  }

  try {
    const outgoingForm = new FormData();
    outgoingForm.append("file", file, file.name);

    const upstream = await fetch(
      `${backend}/api/projects/${id}/sessions/validate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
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
      { detail: "Unable to connect to backend." },
      { status: 502 }
    );
  }
}
