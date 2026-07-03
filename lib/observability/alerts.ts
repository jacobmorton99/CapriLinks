import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { AlertThreshold, AlertEvent, QueueMetrics } from "./types";

// Threshold definitions. Evaluate functions are pure — no DB access.
// Add new thresholds here; the cron health-check evaluates all of them each run.
export const ALERT_THRESHOLDS: AlertThreshold[] = [
  {
    key:         "email_dead_letter",
    title:       "Email Dead-Letter Queue Growing",
    description: "Email dead-letter queue has 5 or more items requiring investigation",
    severity:    "error",
    evaluate:    (m) => m.emailQueue.deadLetter >= 5
  },
  {
    key:         "email_queue_depth",
    title:       "Email Queue Depth Elevated",
    description: "Email outbox has 50 or more pending or leased items",
    severity:    "warning",
    evaluate:    (m) => m.emailQueue.pending + m.emailQueue.leased >= 50
  },
  {
    key:         "email_suppression_spike",
    title:       "Email Suppression List Growing",
    description: "Email suppression list has 20 or more entries — deliverability may be affected",
    severity:    "warning",
    evaluate:    (m) => m.emailQueue.suppressions >= 20
  },
  {
    key:         "communication_dead_letter",
    title:       "Communication Dead-Letter Queue Growing",
    description: "Communication outbox dead-letter queue has 5 or more items",
    severity:    "error",
    evaluate:    (m) => m.communicationQueue.deadLetter >= 5
  },
  {
    key:         "communication_queue_depth",
    title:       "Communication Queue Depth Elevated",
    description: "Communication outbox has 50 or more pending or processing items",
    severity:    "warning",
    evaluate:    (m) => m.communicationQueue.pending + m.communicationQueue.processing >= 50
  }
];

// Evaluate all alert thresholds against current metrics.
// Fires DB alert records for breached thresholds and returns the fired alert events.
export async function evaluateAlerts(metrics: QueueMetrics): Promise<AlertEvent[]> {
  const fired: AlertEvent[] = [];
  const supabase = createAdminClient();

  for (const threshold of ALERT_THRESHOLDS) {
    if (!threshold.evaluate(metrics)) continue;

    try {
      const { data } = await supabase.rpc("record_alert_event", {
        p_alert_key:   threshold.key,
        p_severity:    threshold.severity,
        p_title:       threshold.title,
        p_description: threshold.description,
        p_context:     {
          emailQueue:         metrics.emailQueue,
          communicationQueue: metrics.communicationQueue
        } as never
      });
      if (data) {
        fired.push({
          id:          data as string,
          alertKey:    threshold.key,
          severity:    threshold.severity,
          title:       threshold.title,
          description: threshold.description,
          context:     {},
          createdAt:   new Date().toISOString()
        });
      }
    } catch {
      // Alert recording failure must not interrupt the cron health-check run
    }
  }

  return fired;
}

// Retrieve recent open alert events for admin dashboards.
export async function getOpenAlerts(limit = 20): Promise<AlertEvent[]> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("alert_events")
    .select("*")
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id:          row.id,
    alertKey:    row.alert_key,
    severity:    row.severity as AlertEvent["severity"],
    title:       row.title,
    description: row.description,
    context:     (row.context as Record<string, unknown>) ?? {},
    resolvedAt:  row.resolved_at ?? undefined,
    createdAt:   row.created_at
  }));
}
