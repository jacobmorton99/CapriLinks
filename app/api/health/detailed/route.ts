import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getPlatformHealthSummary } from "@/lib/observability/health";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Admin health check endpoint — returns full platform health summary.
// Requires authenticated platform role. Never exposed publicly.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: hasPlatformAccess } = await supabase.rpc("has_platform_role", {
    allowed_roles: ["platform_admin", "operations", "support", "analyst"]
  });

  if (!hasPlatformAccess) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const summary = await getPlatformHealthSummary();
  const httpStatus = summary.status === "unhealthy" ? 503 : summary.status === "degraded" ? 200 : 200;

  return NextResponse.json(summary, { status: httpStatus });
}
