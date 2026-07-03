import "server-only";

import type { ObservabilityProvider } from "../provider";
import type { ObservabilityEvent, TraceContext } from "../types";
import { randomUUID } from "crypto";

// NoopObservabilityProvider: safe default used until a real provider is connected.
// In development it logs to console; in test environments it is silent.
// Never contacts any external endpoint. No credentials required.
export class NoopObservabilityProvider implements ObservabilityProvider {
  readonly name = "noop";

  captureError(error: Error, context?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === "test") return;
    if (process.env.NODE_ENV === "development") {
      console.error("[observability:noop]", error.message, context ?? {});
    }
  }

  captureEvent(event: ObservabilityEvent): void {
    if (process.env.NODE_ENV === "test") return;
    if (process.env.NODE_ENV === "development") {
      const level =
        event.severity === "error" || event.severity === "critical"
          ? "error"
          : event.severity === "warning"
          ? "warn"
          : "log";
      console[level]("[observability:noop]", event.eventType, event.message, event.context ?? {});
    }
  }

  startTrace(_name: string, _parentContext?: TraceContext): TraceContext {
    return {
      traceId: randomUUID(),
      spanId: randomUUID(),
      startedAt: Date.now()
    };
  }

  identifyUser(_userId: string, _metadata?: Record<string, unknown>): void {
    // no-op: real providers use this to associate errors with users
  }

  isConfigured(): boolean {
    return true;
  }
}
