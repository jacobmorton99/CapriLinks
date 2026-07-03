import { NextResponse } from "next/server";

import { isCommunicationCronAuthorized } from "@/lib/communications/internal-auth";
import { processEmailOutbox } from "@/lib/email/worker";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isCommunicationCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const outcomes = await processEmailOutbox();
    const summary = {
      sent:           0,
      retryScheduled: 0,
      deadLettered:   0,
      suppressed:     0,
      failed:         0
    };
    for (const outcome of outcomes) {
      if (outcome.status === "sent")            summary.sent           += 1;
      if (outcome.status === "retry_scheduled") summary.retryScheduled += 1;
      if (outcome.status === "dead_lettered")   summary.deadLettered   += 1;
      if (outcome.status === "suppressed")      summary.suppressed     += 1;
      if (outcome.status === "failed")          summary.failed         += 1;
    }
    return NextResponse.json({ ok: true, claimed: outcomes.length, summary });
  } catch {
    return NextResponse.json({ ok: false, error: "Email outbox processing failed" }, { status: 500 });
  }
}
