import "server-only";

import type { ObservabilityEvent, TraceContext } from "./types";

// The only contract between the platform observability layer and external providers
// (Sentry, Datadog, OpenTelemetry, PostHog, etc.).
// Implement this interface to connect any real provider without changing callers.
export interface ObservabilityProvider {
  readonly name: string;
  captureError(error: Error, context?: Record<string, unknown>): void;
  captureEvent(event: ObservabilityEvent): void;
  startTrace(name: string, parentContext?: TraceContext): TraceContext;
  identifyUser(userId: string, metadata?: Record<string, unknown>): void;
  isConfigured(): boolean;
}
