import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getOrgInvoices } from "@/lib/billing/invoices";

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

  const invoices = await getOrgInvoices(membership.organization_id);
  return NextResponse.json({ invoices });
}
