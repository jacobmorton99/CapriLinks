import "server-only";

import { randomUUID } from "crypto";
import type { TraceContext } from "./types";

// Generates a trace ID for request correlation. Designed to interop with
// OpenTelemetry W3C Trace Context when a real provider is configured.
export function generateTraceId(): string {
  return randomUUID();
}

export function createTrace(_name?: string): TraceContext {
  return {
    traceId: generateTraceId(),
    spanId: generateTraceId(),
    startedAt: Date.now()
  };
}

// Read the trace ID propagated from the request. Checks standard headers
// (x-trace-id, x-request-id, traceparent) in priority order.
export function getRequestTraceId(headers: Headers): string {
  return (
    headers.get("x-trace-id") ??
    headers.get("x-request-id") ??
    parseTraceparentId(headers.get("traceparent")) ??
    generateTraceId()
  );
}

// Extract the trace-id portion from a W3C traceparent header.
// Format: 00-{traceId}-{parentId}-{flags}
function parseTraceparentId(traceparent: string | null): string | null {
  if (!traceparent) return null;
  const parts = traceparent.split("-");
  return parts.length === 4 && parts[1]?.length === 32 ? parts[1] : null;
}
