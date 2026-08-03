import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_EVENTS = new Set(["packages_viewed", "worker_expanded", "package_selected", "signup_started"]);
const ALLOWED_PLANS = new Set(["standard", "pro", "pro_plus"]);

function truncate(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  return value.slice(0, max);
}

/**
 * Anonymous, best-effort conversion-funnel capture for the public website.
 * No PII, no auth required. Always returns 204 so a slow/failed insert never
 * surfaces as a client-visible error — this must never block navigation.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const eventName = typeof body?.eventName === "string" ? body.eventName : null;

    if (!eventName || !ALLOWED_EVENTS.has(eventName)) {
      return new NextResponse(null, { status: 204 });
    }

    const planSlug = truncate(body?.planSlug, 32);
    const workerRoleId = truncate(body?.workerRoleId, 128);
    const path = truncate(body?.path, 256);
    const sessionId = truncate(body?.sessionId, 128);

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return new NextResponse(null, { status: 204 });
    }

    const admin = createAdminClient();
    await admin.from("website_funnel_events").insert({
      event_name: eventName,
      plan_slug: planSlug && ALLOWED_PLANS.has(planSlug) ? planSlug : null,
      worker_role_id: workerRoleId,
      path,
      session_id: sessionId
    });
  } catch {
    // Best-effort only — never surface analytics failures to the visitor.
  }

  return new NextResponse(null, { status: 204 });
}
