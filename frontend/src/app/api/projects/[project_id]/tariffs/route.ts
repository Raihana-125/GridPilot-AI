import { NextRequest } from "next/server";
import { proxyProjectResource } from "@/lib/server/project-resource-proxy";

type Context = {
  params: Promise<{ project_id: string }>;
};

export async function GET(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "tariffs", "GET"
  );
}

export async function POST(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "tariffs", "POST"
  );
}
