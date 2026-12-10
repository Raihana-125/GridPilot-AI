import { NextRequest } from "next/server";
import { proxyProjectResource } from "@/lib/server/project-resource-proxy";

type Context = {
  params: Promise<{ project_id: string; tariff_id: string }>;
};

const getId = (params: { tariff_id: string }) => params.tariff_id;

export async function GET(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "tariffs", "GET", getId
  );
}

export async function PATCH(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "tariffs", "PATCH", getId
  );
}

export async function DELETE(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "tariffs", "DELETE", getId
  );
}
