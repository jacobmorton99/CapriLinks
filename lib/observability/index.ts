import "server-only";

export { logger, log } from "./logger";
export { captureError, classifyError } from "./errors";
export { createTrace, generateTraceId, getRequestTraceId } from "./tracer";
export { emitEvent } from "./events";
export { getQueueMetrics } from "./metrics";
export {
  getPlatformHealthSummary,
  checkDatabaseConnectivity,
  checkEmailQueue,
  checkCommunicationQueue,
  checkConfiguration,
  recordHealthCheckSnapshot,
  queueStatus
} from "./health";
export { evaluateAlerts, getOpenAlerts, ALERT_THRESHOLDS } from "./alerts";
export {
  registerObservabilityProvider,
  getObservabilityProvider,
  getActiveProviderName,
  isRealProviderConfigured
} from "./registry";

export type {
  ObservabilitySeverity,
  ObservabilityEventType,
  ObservabilityEvent,
  LogLevel,
  LogEntry,
  TraceContext,
  HealthStatus,
  HealthCheckResult,
  PlatformHealthSummary,
  QueueMetrics,
  EmailQueueSnapshot,
  CommunicationQueueSnapshot,
  AlertThreshold,
  AlertEvent,
  AlertSeverity,
  RecordedObservabilityEvent
} from "./types";
export type { ObservabilityProvider } from "./provider";
export type { ErrorClassification } from "./errors";
