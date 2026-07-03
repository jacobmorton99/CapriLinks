import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { approveSubscriptionActivation } from "@/lib/billing/subscriptions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST /api/billing/subscriptions/:id/activate
// Platform admin only — approves a pending_activation subscription.
// This is the moment the subscription period begins.
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: hasRole } = await supabase.rpc("has_platform_role", {
    allowed_roles: ["platform_admin", "operations", "billing_admin"]
  });
  if (!hasRole) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  try {
    const result = await approveSubscriptionActivation(id);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Activation failed";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
