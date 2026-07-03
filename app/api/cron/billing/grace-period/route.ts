import { NextResponse } from "next/server";

import { isCommunicationCronAuthorized } from "@/lib/communications/internal-auth";
import { suspendExpiredGracePeriods } from "@/lib/billing/subscriptions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Daily cron: suspends past_due subscriptions whose 7-day grace period has expired.
// Configured to run once per day in vercel.json.
// Activated_services records are NOT modified — configuration survives suspension
// so reactivation requires only a payment event, not a setup rebuild.
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured — grace-period suspension is disabled. Set CRON_SECRET in production." },
      { status: 503 }
    );
  }

  if (!isCommunicationCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await suspendExpiredGracePeriods();
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ ok: false, error: "Grace period suspension failed" }, { status: 500 });
  }
}
