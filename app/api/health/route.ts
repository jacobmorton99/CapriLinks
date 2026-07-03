import { NextResponse } from "next/server";

import { checkDatabaseConnectivity } from "@/lib/observability/health";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Public health check endpoint — used by Vercel health monitoring, uptime services,
// and load balancer probes. Returns no sensitive data.
export async function GET() {
  const db = await checkDatabaseConnectivity();

  const ok = db.status === "healthy";
  const status = ok ? 200 : 503;

  return NextResponse.json(
    {
      ok,
      status: db.status,
      checks: { database: db.status }
    },
    { status }
  );
}
