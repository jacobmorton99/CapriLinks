import { NextResponse } from "next/server";

import { isCommunicationCronAuthorized } from "@/lib/communications/internal-auth";
import { checkConfiguration, getPlatformHealthSummary, recordHealthCheckSnapshot } from "@/lib/observability/health";
import { evaluateAlerts } from "@/lib/observability/alerts";
import { emitEvent } from "@/lib/observability/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Periodic observability health check cron. Runs on a schedule (e.g. every 5 minutes).
// Reuses isCommunicationCronAuthorized (CRON_SECRET bearer token) for consistency.
// Records health snapshots and fires alert events on threshold breaches.
export async function GET(request: Request) {
  if (!isCommunicationCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [summary, configCheck] = await Promise.all([
      getPlatformHealthSummary(),
      Promise.resolve(checkConfiguration())
    ]);

    const allChecks = [...summary.checks, configCheck];

    // Persist individual check snapshots for trend analysis
    await Promise.allSettled(
      allChecks.map((check) => recordHealthCheckSnapshot(check.name, check))
    );

    // Evaluate alert thresholds and fire events for breaches
    const firedAlerts = await evaluateAlerts(summary.queueMetrics);

    // Emit a platform observability event when health degrades or recovers
    if (summary.status !== "healthy") {
      await emitEvent({
        eventType:  "health.degraded",
        severity:   summary.status === "unhealthy" ? "error" : "warning",
        source:     "observability_cron",
        message:    `Platform health is ${summary.status}`,
        context:    {
          checks:        summary.checks.map((c) => ({ name: c.name, status: c.status })),
          openAlerts:    summary.openAlerts,
          errorsLastHour: summary.errorsLastHour
        }
      });
    }

    return NextResponse.json({
      ok:             true,
      platformStatus: summary.status,
      checks:         allChecks.map((c) => ({ name: c.name, status: c.status })),
      firedAlerts:    firedAlerts.length,
      openAlerts:     summary.openAlerts
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Health check failed" }, { status: 500 });
  }
}
