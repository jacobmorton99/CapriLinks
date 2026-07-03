import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getObservabilityProvider } from "./registry";
import { logger } from "./logger";
import type { ObservabilityEvent, ObservabilitySeverity } from "./types";

const PERSIST_SEVERITIES: ObservabilitySeverity[] = ["warning", "error", "critical"];

// Emit a platform operational event.
// Always logs to structured console. Forwards to the active provider.
// Persists to observability_events for severities at warning and above.
// Never throws — observability must not interrupt callers.
export async function emitEvent(event: ObservabilityEvent): Promise<void> {
  const logLevel =
    event.severity === "critical" || event.severity === "error"
      ? "error"
      : event.severity === "warning"
      ? "warn"
      : "info";

  logger[logLevel](
    event.message,
    { source: event.source, eventType: event.eventType, ...event.context },
    event.traceId
  );

  try {
    getObservabilityProvider().captureEvent(event);
  } catch {
    // intentionally swallowed
  }

  if (!PERSIST_SEVERITIES.includes(event.severity)) return;

  try {
    const supabase = createAdminClient();
    await supabase.rpc("record_observability_event", {
      p_event_type:       event.eventType,
      p_severity:         event.severity,
      p_source:           event.source,
      p_message:          event.message,
      p_context:          (event.context ?? {}) as never,
      p_organization_id:  event.organizationId ?? null,
      p_location_id:      event.locationId ?? null,
      p_trace_id:         event.traceId ?? null
    });
  } catch {
    // DB write failure must not surface — if the DB is the problem we need
    // the console/provider output to still land.
  }
}
