import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  EnqueueEmailParams,
  EmailOutboxItem,
  EmailSendResult,
  EmailEventType,
  EmailQueueMetrics
} from "./types";

export async function enqueueEmail(params: EnqueueEmailParams): Promise<string> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("enqueue_email", {
    p_idempotency_key:    params.idempotencyKey,
    p_email_type:         params.emailType,
    p_template_key:       params.templateKey,
    p_recipient_email:    params.recipientEmail,
    p_recipient_name:     params.recipientName ?? null,
    p_reply_to:           params.replyTo ?? null,
    p_organization_id:    params.organizationId ?? null,
    p_location_id:        params.locationId ?? null,
    p_actor_user_id:      params.actorUserId ?? null,
    p_template_variables: (params.templateVariables ?? {}) as never,
    p_metadata:           (params.metadata ?? {}) as never
  });
  if (error) throw error;
  return data as string;
}

export async function claimEmailBatch(batchSize = 10, leaseSeconds = 300): Promise<EmailOutboxItem[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("claim_email_batch", {
    p_batch_size:    batchSize,
    p_lease_seconds: leaseSeconds
  });
  if (error) throw error;
  return (data as unknown as EmailOutboxItem[]) ?? [];
}

export async function releaseExpiredLeases(): Promise<number> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("release_expired_email_leases");
  if (error) throw error;
  return (data as number) ?? 0;
}

export async function markEmailSent(
  outboxId: string,
  leaseToken: string,
  providerName: string,
  result: EmailSendResult
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase.rpc("mark_email_sent", {
    p_outbox_id:           outboxId,
    p_lease_token:         leaseToken,
    p_provider_name:       providerName,
    p_provider_message_id: result.providerMessageId ?? null,
    p_response_metadata:   (result.responseMetadata ?? null) as never
  });
  if (error) throw error;
}

export async function markEmailFailed(
  outboxId: string,
  leaseToken: string,
  providerName: string,
  result: EmailSendResult
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase.rpc("mark_email_failed", {
    p_outbox_id:              outboxId,
    p_lease_token:            leaseToken,
    p_error_message:          result.errorMessage ?? "Unknown delivery failure",
    p_error_code:             result.errorCode ?? null,
    p_failure_classification: (result.failureClassification ?? "unknown") as never,
    p_provider_name:          providerName,
    p_response_metadata:      (result.responseMetadata ?? null) as never
  });
  if (error) throw error;
}

export async function recordEmailEvent(params: {
  providerName: string;
  providerMessageId: string;
  eventType: EmailEventType;
  eventData?: Record<string, unknown>;
  occurredAt?: Date;
}): Promise<string> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("record_email_event", {
    p_provider_name:       params.providerName,
    p_provider_message_id: params.providerMessageId,
    p_event_type:          params.eventType as never,
    p_event_data:          (params.eventData ?? {}) as never,
    p_occurred_at:         (params.occurredAt ?? new Date()).toISOString()
  });
  if (error) throw error;
  return data as string;
}

export async function getEmailQueueMetrics(): Promise<EmailQueueMetrics> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("get_email_queue_metrics");
  if (error) throw error;
  return data as unknown as EmailQueueMetrics;
}

export async function isSuppressed(email: string): Promise<boolean> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("email_suppressions")
    .select("id")
    .eq("email_address", email.toLowerCase())
    .limit(1);
  return (data?.length ?? 0) > 0;
}
