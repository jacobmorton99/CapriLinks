import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { QueueMetrics, EmailQueueSnapshot, CommunicationQueueSnapshot } from "./types";

const DEFAULT_EMAIL_QUEUE: EmailQueueSnapshot = {
  pending: 0,
  leased: 0,
  deadLetter: 0,
  suppressions: 0
};

const DEFAULT_COMMUNICATION_QUEUE: CommunicationQueueSnapshot = {
  pending: 0,
  processing: 0,
  deadLetter: 0
};

// Fetch current queue depth metrics from both the email outbox and communication outbox.
// Returns safe defaults on error so callers can always render a health view.
export async function getQueueMetrics(): Promise<QueueMetrics> {
  const supabase = createAdminClient();

  const [emailResult, commResult] = await Promise.allSettled([
    supabase.rpc("get_email_queue_metrics"),
    supabase.rpc("get_communication_queue_metrics")
  ]);

  const emailRaw =
    emailResult.status === "fulfilled" && !emailResult.value.error
      ? (emailResult.value.data as Record<string, number> | null)
      : null;

  const commRaw =
    commResult.status === "fulfilled" && !commResult.value.error
      ? (commResult.value.data as Record<string, number> | null)
      : null;

  return {
    emailQueue: emailRaw
      ? {
          pending:      emailRaw["pending"]     ?? 0,
          leased:       emailRaw["leased"]      ?? 0,
          deadLetter:   emailRaw["dead_letter"] ?? 0,
          suppressions: emailRaw["suppressions"] ?? 0
        }
      : DEFAULT_EMAIL_QUEUE,
    communicationQueue: commRaw
      ? {
          pending:    commRaw["pending"]     ?? 0,
          processing: commRaw["processing"]  ?? 0,
          deadLetter: commRaw["dead_letter"] ?? 0
        }
      : DEFAULT_COMMUNICATION_QUEUE
  };
}
