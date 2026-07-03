import "server-only";

export type ObservabilitySeverity = "debug" | "info" | "warning" | "error" | "critical";
export type AlertSeverity = "warning" | "error" | "critical";
export type LogLevel = "debug" | "info" | "warn" | "error";
export type HealthStatus = "healthy" | "degraded" | "unhealthy" | "unknown";

// Namespaced event type strings — extensible; not an enum.
export type ObservabilityEventType =
  | "error.captured"
  | "error.unhandled"
  | "queue.depth_exceeded"
  | "queue.dead_letter_threshold"
  | "queue.suppression_threshold"
  | "worker.completed"
  | "worker.failed"
  | "health.degraded"
  | "health.recovered"
  | "health.check_failed"
  | "alert.fired"
  | "alert.resolved"
  | "communication.entitlement_denied"
  | "communication.outbound_blocked"
  | "email.suppression_added"
  | "email.worker_completed"
  | "email.dead_letter_threshold"
  | "incident.investigation_started"
  | string; // open union — providers can extend with their own types

export interface ObservabilityEvent {
  eventType: ObservabilityEventType;
  severity: ObservabilitySeverity;
  source: string;
  message: string;
  context?: Record<string, unknown>;
  organizationId?: string;
  locationId?: string;
  traceId?: string;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
  traceId?: string;
  timestamp: string;
}

export interface TraceContext {
  traceId: string;
  spanId: string;
  startedAt: number;
}

export interface HealthCheckResult {
  name: string;
  status: HealthStatus;
  message?: string;
  details?: Record<string, unknown>;
  checkedAt: string;
}

export interface EmailQueueSnapshot {
  pending: number;
  leased: number;
  deadLetter: number;
  suppressions: number;
}

export interface CommunicationQueueSnapshot {
  pending: number;
  processing: number;
  deadLetter: number;
}

export interface QueueMetrics {
  emailQueue: EmailQueueSnapshot;
  communicationQueue: CommunicationQueueSnapshot;
}

export interface PlatformHealthSummary {
  status: HealthStatus;
  checks: HealthCheckResult[];
  queueMetrics: QueueMetrics;
  openAlerts: number;
  errorsLastHour: number;
  checkedAt: string;
}

export interface AlertThreshold {
  key: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  evaluate: (metrics: QueueMetrics) => boolean;
}

export interface AlertEvent {
  id: string;
  alertKey: string;
  severity: AlertSeverity;
  title: string;
  description: string;
  context: Record<string, unknown>;
  resolvedAt?: string;
  createdAt: string;
}

export interface RecordedObservabilityEvent {
  id: string;
  eventType: string;
  severity: ObservabilitySeverity;
  source: string;
  message: string;
  context: Record<string, unknown>;
  organizationId?: string;
  locationId?: string;
  traceId?: string;
  createdAt: string;
}
