import "server-only";

import { enqueueEmail } from "./outbox";

// ─── ORGANIZATION INVITATION ──────────────────────────────────────────────────

export async function sendOrganizationInvitation(params: {
  invitationId: string;
  recipientEmail: string;
  organizationName: string;
  invitationUrl: string;
  expiresAt: string;
  organizationId: string;
  actorUserId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `organization_invitation:${params.invitationId}`,
    emailType:         "organization_invitation",
    templateKey:       "organization_invitation",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    actorUserId:       params.actorUserId,
    templateVariables: {
      organization_name: params.organizationName,
      invitation_url:    params.invitationUrl,
      expires_at:        params.expiresAt
    }
  });
}

// ─── ACCOUNT ASSISTANCE ───────────────────────────────────────────────────────

export async function sendAccountAssistance(params: {
  requestId: string;
  recipientEmail: string;
  actionUrl: string;
  expiresAt: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `account_assistance:${params.requestId}`,
    emailType:         "account_assistance",
    templateKey:       "account_assistance",
    recipientEmail:    params.recipientEmail,
    templateVariables: {
      action_url:  params.actionUrl,
      expires_at:  params.expiresAt
    }
  });
}

// ─── ACTIVATION STATUS ────────────────────────────────────────────────────────

export async function sendActivationApproved(params: {
  activationId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `activation_approved:${params.activationId}`,
    emailType:         "activation_approved",
    templateKey:       "activation_approved",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      dashboard_url:     params.dashboardUrl
    }
  });
}

export async function sendActivationRejected(params: {
  activationId: string;
  recipientEmail: string;
  locationName: string;
  reason: string;
  supportUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `activation_rejected:${params.activationId}`,
    emailType:         "activation_rejected",
    templateKey:       "activation_rejected",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      location_name: params.locationName,
      reason:        params.reason,
      support_url:   params.supportUrl
    }
  });
}

// ─── PROFILE REVIEW ───────────────────────────────────────────────────────────

export async function sendProfileReviewRequested(params: {
  revisionId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  reviewerName: string;
  reviewUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `profile_review_requested:${params.revisionId}`,
    emailType:         "profile_review_requested",
    templateKey:       "profile_review_requested",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      reviewer_name:     params.reviewerName,
      review_url:        params.reviewUrl
    }
  });
}

// ─── SUPPORT ──────────────────────────────────────────────────────────────────

export async function sendSupportAcknowledgement(params: {
  ticketId: string;
  recipientEmail: string;
  ticketSubject: string;
  statusUrl: string;
  organizationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `support_acknowledgement:${params.ticketId}`,
    emailType:         "support_acknowledgement",
    templateKey:       "support_acknowledgement",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    templateVariables: {
      ticket_subject: params.ticketSubject,
      ticket_id:      params.ticketId.slice(0, 8).toUpperCase(),
      status_url:     params.statusUrl
    }
  });
}

// ─── NOTIFICATION DIGEST ──────────────────────────────────────────────────────

export async function sendNotificationDigest(params: {
  digestId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  notificationCount: number;
  period: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `notification_digest:${params.digestId}`,
    emailType:         "notification_digest",
    templateKey:       "notification_digest",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name:  params.organizationName,
      location_name:      params.locationName,
      notification_count: String(params.notificationCount),
      period:             params.period,
      dashboard_url:      params.dashboardUrl
    }
  });
}

// ─── RELIABILITY ALERT ────────────────────────────────────────────────────────

export async function sendReliabilityAlert(params: {
  eventId: string;
  recipientEmail: string;
  eventSummary: string;
  severity: string;
  detectedAt: string;
  adminUrl: string;
  organizationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `reliability_alert:${params.eventId}`,
    emailType:         "reliability_alert",
    templateKey:       "reliability_alert",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    templateVariables: {
      event_summary: params.eventSummary,
      severity:      params.severity.toUpperCase(),
      detected_at:   params.detectedAt,
      admin_url:     params.adminUrl
    }
  });
}

// ─── BILLING LIFECYCLE ─────────────────────────────────────────────────────────

export async function sendPaymentConfirmed(params: {
  eventId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `payment_confirmed:${params.eventId}`,
    emailType:         "payment_confirmed",
    templateKey:       "payment_confirmed",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      dashboard_url:     params.dashboardUrl
    }
  });
}

export async function sendPaymentPastDue(params: {
  eventId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `past_due:${params.eventId}`,
    emailType:         "past_due",
    templateKey:       "past_due",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      dashboard_url:     params.dashboardUrl
    }
  });
}

export async function sendSubscriptionSuspended(params: {
  eventId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `suspended:${params.eventId}`,
    emailType:         "suspended",
    templateKey:       "suspended",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      dashboard_url:     params.dashboardUrl
    }
  });
}

export async function sendSubscriptionReactivated(params: {
  eventId: string;
  recipientEmail: string;
  organizationName: string;
  locationName: string;
  dashboardUrl: string;
  organizationId: string;
  locationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `reactivated:${params.eventId}`,
    emailType:         "reactivated",
    templateKey:       "reactivated",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    locationId:        params.locationId,
    templateVariables: {
      organization_name: params.organizationName,
      location_name:     params.locationName,
      dashboard_url:     params.dashboardUrl
    }
  });
}

// ─── ADMINISTRATIVE NOTICE ────────────────────────────────────────────────────

export async function sendAdministrativeNotice(params: {
  noticeId: string;
  recipientEmail: string;
  subjectLine: string;
  bodyText: string;
  actionUrl: string;
  actionLabel: string;
  organizationId?: string;
}): Promise<string> {
  return enqueueEmail({
    idempotencyKey:    `administrative_notice:${params.noticeId}`,
    emailType:         "administrative_notice",
    templateKey:       "administrative_notice",
    recipientEmail:    params.recipientEmail,
    organizationId:    params.organizationId,
    templateVariables: {
      subject_line: params.subjectLine,
      body_text:    params.bodyText,
      action_url:   params.actionUrl,
      action_label: params.actionLabel
    }
  });
}
