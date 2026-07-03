import "server-only";

import type { LogEntry, LogLevel } from "./types";

// Structured JSON logger. All output is machine-parseable for future log aggregation
// (Datadog Logs, CloudWatch, Vercel Log Drains, etc.).
// Suppressed in test environments to keep test output clean.

export function log(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
  traceId?: string
): void {
  if (process.env.NODE_ENV === "test") return;

  const entry: LogEntry = {
    level,
    message,
    ...(context && Object.keys(context).length > 0 ? { context } : {}),
    ...(traceId ? { traceId } : {}),
    timestamp: new Date().toISOString()
  };

  const output = JSON.stringify(entry);

  if (level === "error") {
    console.error(output);
  } else if (level === "warn") {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>, traceId?: string) =>
    log("debug", message, context, traceId),
  info: (message: string, context?: Record<string, unknown>, traceId?: string) =>
    log("info", message, context, traceId),
  warn: (message: string, context?: Record<string, unknown>, traceId?: string) =>
    log("warn", message, context, traceId),
  error: (message: string, context?: Record<string, unknown>, traceId?: string) =>
    log("error", message, context, traceId)
};
