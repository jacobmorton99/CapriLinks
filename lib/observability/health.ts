import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getQueueMetrics } from "./metrics";
import { ALERT_THRESHOLDS } from "./alerts";
import type { HealthCheckResult, HealthStatus, PlatformHealthSummary, QueueMetrics } from "./types";

const EMAIL_DEAD_LETTER_WARN   = 5;
const EMAIL_QUEUE_DEPTH_WARN   = 50;
const COMM_DEAD_LETTER_WARN    = 5;
const COMM_QUEUE_DEPTH_WARN    = 50;

// Exported for use by the platform-health admin page when it needs a summary status.
export function queueStatus(metrics: QueueMetrics): HealthStatus {
  const { emailQueue, communicationQueue } = metrics;
  if (
    emailQueue.deadLetter >= EMAIL_DEAD_LETTER_WARN ||
    communicationQueue.deadLetter >= COMM_DEAD_LETTER_WARN
  ) return "unhealthy";
  if (
    emailQueue.pending + emailQueue.leased >= EMAIL_QUEUE_DEPTH_WARN ||
    communicationQueue.pending + communicationQueue.processing >= COMM_QUEUE_DEPTH_WARN
  ) return "degraded";
  return "healthy";
}

export async function checkDatabaseConnectivity(): Promise<HealthCheckResult> {
  const checkedAt = new Date().toISOString();
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("organizations").select("id").limit(1);
    if (error) {
      return { name: "database", status: "unhealthy", message: error.message, checkedAt };
    }
    return { name: "database", status: "healthy", checkedAt };
  } catch (err) {
    return {
      name: "database",
      status: "unhealthy",
      message: err instanceof Error ? err.message : "Database connectivity check failed",
      checkedAt
    };
  }
}

export async function checkEmailQueue(metrics?: QueueMetrics): Promise<HealthCheckResult> {
  const checkedAt = new Date().toISOString();
  const m = metrics ?? await getQueueMetrics();
  const { emailQueue } = m;
  if (emailQueue.deadLetter >= EMAIL_DEAD_LETTER_WARN) {
    return {
      name: "email_queue",
      status: "unhealthy",
      message: `Email dead-letter queue has ${emailQueue.deadLetter} items`,
      details: { ...emailQueue },
      checkedAt
    };
  }
  if (emailQueue.pending + emailQueue.leased >= EMAIL_QUEUE_DEPTH_WARN) {
    return {
      name: "email_queue",
      status: "degraded",
      message: `Email queue depth is ${emailQueue.pending + emailQueue.leased}`,
      details: { ...emailQueue },
      checkedAt
    };
  }
  return { name: "email_queue", status: "healthy", details: { ...emailQueue }, checkedAt };
}

export async function checkCommunicationQueue(metrics?: QueueMetrics): Promise<HealthCheckResult> {
  const checkedAt = new Date().toISOString();
  const m = metrics ?? await getQueueMetrics();
  const { communicationQueue } = m;
  if (communicationQueue.deadLetter >= COMM_DEAD_LETTER_WARN) {
    return {
      name: "communication_queue",
      status: "unhealthy",
      message: `Communication dead-letter queue has ${communicationQueue.deadLetter} items`,
      details: { ...communicationQueue },
      checkedAt
    };
  }
  if (communicationQueue.pending + communicationQueue.processing >= COMM_QUEUE_DEPTH_WARN) {
    return {
      name: "communication_queue",
      status: "degraded",
      message: `Communication queue depth is ${communicationQueue.pending + communicationQueue.processing}`,
      details: { ...communicationQueue },
      checkedAt
    };
  }
  return { name: "communication_queue", status: "healthy", details: { ...communicationQueue }, checkedAt };
}

export async function getPlatformHealthSummary(): Promise<PlatformHealthSummary> {
  const queueMetrics = await getQueueMetrics();

  const [dbCheck, emailCheck, commCheck] = await Promise.all([
    checkDatabaseConnectivity(),
    checkEmailQueue(queueMetrics),
    checkCommunicationQueue(queueMetrics)
  ]);

  const checks = [dbCheck, emailCheck, commCheck];

  const overallStatus: HealthStatus = checks.some((c) => c.status === "unhealthy")
    ? "unhealthy"
    : checks.some((c) => c.status === "degraded")
    ? "degraded"
    : "healthy";

  // Count open alerts from DB for the summary
  let openAlerts = 0;
  let errorsLastHour = 0;
  try {
    const supabase = createAdminClient();
    const { data: summary } = await supabase.rpc("get_platform_health_summary");
    if (summary && typeof summary === "object") {
      const s = summary as Record<string, number>;
      openAlerts = s["open_alerts"] ?? 0;
      errorsLastHour = s["errors_last_hour"] ?? 0;
    }
  } catch {
    // DB metrics unavailable — continue with zeros; the DB check result captures the failure
  }

  // Evaluate current alert thresholds
  const firedThresholds = ALERT_THRESHOLDS.filter((t) => t.evaluate(queueMetrics));
  if (firedThresholds.length > 0) {
    openAlerts = Math.max(openAlerts, firedThresholds.length);
  }

  return {
    status: overallStatus,
    checks,
    queueMetrics,
    openAlerts,
    errorsLastHour,
    checkedAt: new Date().toISOString()
  };
}

// Validates that all runtime environment variables required for the platform to
// function are present. Returns unhealthy (not degraded) on any missing var so
// that deployment readiness checks surface configuration gaps immediately.
export function checkConfiguration(): HealthCheckResult {
  const required = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CRON_SECRET"
  ];
  const missing = required.filter((key) => !process.env[key]);
  const checkedAt = new Date().toISOString();
  if (missing.length > 0) {
    return {
      name: "configuration",
      status: "unhealthy",
      message: `Missing required environment variables: ${missing.join(", ")}`,
      details: { missing, requiredCount: required.length },
      checkedAt
    };
  }
  return {
    name: "configuration",
    status: "healthy",
    details: { requiredCount: required.length, allPresent: true },
    checkedAt
  };
}

export async function recordHealthCheckSnapshot(
  checkName: string,
  result: HealthCheckResult
): Promise<void> {
  try {
    const supabase = createAdminClient();
    await supabase.rpc("record_health_check_snapshot", {
      p_check_name: checkName,
      p_status:     result.status as never,
      p_message:    result.message ?? null,
      p_details:    (result.details ?? {}) as never
    });
  } catch {
    // Health snapshot write failure must not interrupt the health check flow
  }
}
