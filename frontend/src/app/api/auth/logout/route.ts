import { NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookie,
  isSameOrigin,
} from "@/lib/server/auth-backend";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { detail: "Invalid request origin." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({
    message: "Logged out successfully.",
  });

  clearAuthCookie(response);
  return response;
}
