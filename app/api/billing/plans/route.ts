import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getBillingPlans } from "@/lib/billing/plans";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const plans = await getBillingPlans();
  return NextResponse.json({ plans });
}
