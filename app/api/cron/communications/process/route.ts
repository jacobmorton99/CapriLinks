import { NextResponse } from "next/server";

import { isCommunicationCronAuthorized } from "@/lib/communications/internal-auth";
import { processCommunicationOutbox } from "@/lib/communications/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!isCommunicationCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const results = await processCommunicationOutbox();
    const outcomes = {
      processed: 0,
      retryScheduled: 0,
      quarantined: 0
    };

    for (const result of results) {
      if (result.status === "processed") outcomes.processed += 1;
      if (result.status === "retry_scheduled") outcomes.retryScheduled += 1;
      if (result.status === "quarantined") outcomes.quarantined += 1;
    }

    return NextResponse.json({
      ok: true,
      claimed: results.length,
      outcomes
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Outbox processing failed" },
      { status: 500 }
    );
  }
}
