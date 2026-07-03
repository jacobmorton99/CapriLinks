import "server-only";

import { logger } from "./logger";
import { getObservabilityProvider } from "./registry";

export type ErrorClassification =
  | "authentication"
  | "authorization"
  | "validation"
  | "external_service"
  | "database"
  | "rate_limit"
  | "configuration"
  | "not_found"
  | "unknown";

export function classifyError(error: Error): ErrorClassification {
  const msg = error.message.toLowerCase();
  if (msg.includes("authentication required") || msg.includes("jwt") || msg.includes("session")) return "authentication";
  if (msg.includes("permission") || msg.includes("forbidden") || msg.includes("access required") || msg.includes("role required")) return "authorization";
  if (msg.includes("not found") || msg.includes("does not exist")) return "not_found";
  if (msg.includes("invalid") || msg.includes("required") || msg.includes("must be")) return "validation";
  if (msg.includes("rate limit") || msg.includes("too many")) return "rate_limit";
  if (msg.includes("connection") || msg.includes("timeout") || msg.includes("econnrefused")) return "external_service";
  if (msg.includes("relation") || msg.includes("constraint") || msg.includes("violates") || msg.includes("duplicate")) return "database";
  if (msg.includes("not configured") || msg.includes("missing") && msg.includes("env")) return "configuration";
  return "unknown";
}

export function captureError(
  error: Error | unknown,
  context?: Record<string, unknown>,
  traceId?: string
): void {
  const err = error instanceof Error ? error : new Error(String(error));
  const classification = classifyError(err);

  logger.error(err.message, {
    ...context,
    classification,
    stack: err.stack?.split("\n").slice(0, 5).join(" | ")
  }, traceId);

  // Forward to the active observability provider (Sentry, Datadog, etc.)
  // This never throws — observability must not cascade into caller failures.
  try {
    getObservabilityProvider().captureError(err, { ...context, classification });
  } catch {
    // intentionally swallowed
  }
}
