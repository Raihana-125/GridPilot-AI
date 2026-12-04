import { NextRequest } from "next/server";
import { proxyProjectResource } from "@/lib/server/project-resource-proxy";

type Context = {
  params: Promise<{ project_id: string; config_id: string }>;
};

const getId = (params: { config_id: string }) => params.config_id;

export async function GET(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "site-configurations", "GET", getId
  );
}

export async function PATCH(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "site-configurations", "PATCH", getId
  );
}

export async function DELETE(request: NextRequest, { params }: Context) {
  return proxyProjectResource(
    request, params, "site-configurations", "DELETE", getId
  );
}
