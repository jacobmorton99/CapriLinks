import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getOrgSubscriptions } from "@/lib/billing/subscriptions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (!membership) return NextResponse.json({ error: "No active organization" }, { status: 403 });

  const subscriptions = await getOrgSubscriptions(membership.organization_id);
  return NextResponse.json({ subscriptions });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { planId: string; locationId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.planId) return NextResponse.json({ error: "planId is required" }, { status: 400 });

  try {
    const { data, error } = await supabase.rpc("create_pending_subscription", {
      p_plan_id:     body.planId,
      p_location_id: body.locationId ?? null
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create subscription";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
