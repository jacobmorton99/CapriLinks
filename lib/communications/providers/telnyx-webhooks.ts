import "server-only";

import { createHash } from "node:crypto";

import type { DeliveryReceiptCommand, InboundMessageCommand } from "./contracts";

export type TelnyxWebhookEnvelope = {
  data?: {
    event_type?: string;
    id?: string;
    occurred_at?: string;
    payload?: Record<string, unknown>;
  };
};

export function parseTelnyxWebhookBody(rawBody: string): TelnyxWebhookEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new Error("Telnyx webhook body is not valid JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Telnyx webhook body is not a JSON object");
  }
  return parsed as TelnyxWebhookEnvelope;
}

function payloadDigest(rawBody: string) {
  return createHash("sha256").update(rawBody, "utf8").digest("hex");
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Telnyx field ${name} is required`);
  }
  return value;
}

export function normalizeTelnyxInboundSms(envelope: TelnyxWebhookEnvelope, rawBody: string): InboundMessageCommand {
  const payload = envelope.data?.payload;
  if (!payload) throw new Error("Telnyx webhook payload is missing");

  const eventId = requiredString(envelope.data?.id, "data.id");
  const messagingProfileId = requiredString(payload.messaging_profile_id, "payload.messaging_profile_id");
  const messageId = requiredString(payload.id, "payload.id");
  const from = payload.from as Record<string, unknown> | undefined;
  const to = payload.to as Array<Record<string, unknown>> | undefined;
  const fromAddress = requiredString(from?.phone_number, "payload.from.phone_number");
  const toAddress = requiredString(to?.[0]?.phone_number, "payload.to[0].phone_number");
  const body = typeof payload.text === "string" ? payload.text : "";

  return {
    channel: "sms",
    providerKey: "telnyx",
    providerAccountReference: messagingProfileId,
    externalEventId: eventId,
    providerMessageId: messageId,
    fromAddress,
    toAddress,
    body,
    payloadDigest: payloadDigest(rawBody),
    sanitizedPayload: {
      messaging_profile_id: messagingProfileId,
      message_id: messageId,
      from: fromAddress,
      to: toAddress,
      media_count: Array.isArray(payload.media) ? payload.media.length : 0
    }
  };
}

const DELIVERY_STATUS_MAP: Record<string, DeliveryReceiptCommand["status"]> = {
  queued: "submitted",
  sending: "submitted",
  sent: "sent",
  delivered: "delivered",
  delivery_unconfirmed: "sent",
  sending_failed: "failed",
  delivery_failed: "undelivered"
};

export function normalizeTelnyxDeliveryReceipt(envelope: TelnyxWebhookEnvelope, rawBody: string): DeliveryReceiptCommand | null {
  const payload = envelope.data?.payload;
  if (!payload) throw new Error("Telnyx webhook payload is missing");

  const eventId = requiredString(envelope.data?.id, "data.id");
  const messagingProfileId = requiredString(payload.messaging_profile_id, "payload.messaging_profile_id");
  const messageId = requiredString(payload.id, "payload.id");
  const to = payload.to as Array<Record<string, unknown>> | undefined;
  const rawStatusValue = to?.[0]?.status;
  const rawStatus = typeof rawStatusValue === "string" ? rawStatusValue : undefined;
  const status = rawStatus ? DELIVERY_STATUS_MAP[rawStatus] : undefined;
  if (!status || !rawStatus) return null;

  const errors = Array.isArray(payload.errors) ? (payload.errors as Array<Record<string, unknown>>) : [];
  const firstError = errors[0];
  const errorCode = typeof firstError?.code === "string" ? firstError.code : undefined;
  const errorDetail = typeof firstError?.detail === "string" ? firstError.detail : undefined;

  return {
    channel: "sms",
    providerKey: "telnyx",
    providerAccountReference: messagingProfileId,
    externalEventId: `${eventId}:${rawStatus}`,
    providerMessageId: messageId,
    status,
    payloadDigest: payloadDigest(rawBody),
    errorCode,
    errorDetail,
    sanitizedPayload: {
      messaging_profile_id: messagingProfileId,
      message_id: messageId,
      status: rawStatus,
      error_code: errorCode ?? null
    }
  };
}
