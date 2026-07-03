import "server-only";

export type EmailType =
  | "organization_invitation"
  | "account_assistance"
  | "activation_approved"
  | "activation_rejected"
  | "profile_review_requested"
  | "support_acknowledgement"
  | "notification_digest"
  | "reliability_alert"
  | "administrative_notice"
  | "payment_confirmed"
  | "past_due"
  | "suspended"
  | "reactivated";

export type EmailOutboxStatus = "pending" | "leased" | "sent" | "failed" | "dead_letter";
export type EmailDeliveryStatus = "attempted" | "accepted" | "rejected" | "bounced" | "deferred";
export type EmailEventType =
  | "delivered" | "opened" | "clicked" | "bounced"
  | "complained" | "unsubscribed" | "deferred" | "dropped";

export type EmailFailureClassification =
  | "invalid_recipient"
  | "provider_error"
  | "rate_limited"
  | "template_error"
  | "configuration_error"
  | "blacklisted"
  | "quota_exceeded"
  | "unknown";

export interface EmailAddress {
  email: string;
  name?: string;
}

export interface EmailEnvelope {
  to: EmailAddress;
  from: EmailAddress;
  replyTo?: EmailAddress;
  subject: string;
  textBody: string;
  htmlBody?: string;
  metadata: Record<string, string>;
}

export interface EmailSendResult {
  success: boolean;
  providerMessageId?: string;
  errorMessage?: string;
  errorCode?: string;
  failureClassification?: EmailFailureClassification;
  responseMetadata?: Record<string, unknown>;
}

export interface EmailOutboxItem {
  id: string;
  idempotency_key: string;
  email_type: EmailType;
  template_key: string;
  recipient_email: string;
  recipient_name: string | null;
  reply_to: string | null;
  organization_id: string | null;
  location_id: string | null;
  actor_user_id: string | null;
  template_variables: Record<string, string>;
  status: EmailOutboxStatus;
  attempt_count: number;
  max_attempts: number;
  leased_until: string | null;
  lease_token: string | null;
  last_error: string | null;
  last_attempted_at: string | null;
  next_attempt_at: string;
  sent_at: string | null;
  dead_lettered_at: string | null;
  failure_classification: EmailFailureClassification | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplate {
  id: string;
  template_key: string;
  version: number;
  email_type: EmailType;
  subject_template: string;
  text_body_template: string;
  html_body_template: string;
  is_active: boolean;
}

export interface EnqueueEmailParams {
  idempotencyKey: string;
  emailType: EmailType;
  templateKey: string;
  recipientEmail: string;
  recipientName?: string;
  replyTo?: string;
  organizationId?: string;
  locationId?: string;
  actorUserId?: string;
  templateVariables?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

export interface EmailQueueMetrics {
  pending: number;
  leased: number;
  sent: number;
  dead_letter: number;
  total: number;
  suppressions: number;
}

export interface EmailWorkerOutcome {
  outboxId: string;
  status: "sent" | "retry_scheduled" | "dead_lettered" | "suppressed" | "failed";
  providerMessageId?: string;
  error?: string;
}
