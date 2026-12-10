import { NextRequest } from "next/server";
import { proxyAlgorithmRequest } from "@/lib/server/algorithm-proxy";

export const maxDuration = 120;

type RouteContext = {
  params: Promise<{
    project_id: string;
    path: string[];
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  return proxyAlgorithmRequest(request, context.params, "GET");
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxyAlgorithmRequest(request, context.params, "POST");
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxyAlgorithmRequest(request, context.params, "DELETE");
}
