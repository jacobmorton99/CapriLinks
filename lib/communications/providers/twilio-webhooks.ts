import "server-only";

import { createHash } from "node:crypto";

import type { DeliveryReceiptCommand, InboundMessageCommand } from "./contracts";
import type { SmsWebhookFields } from "./types";

function requiredField(fields: SmsWebhookFields, name: string) {
  const value = fields[name]?.trim();
  if (!value) throw new Error(`Twilio field ${name} is required`);
  return value;
}

function payloadDigest(fields: SmsWebhookFields) {
  const normalized = Object.entries(fields).sort(([left], [right]) => left.localeCompare(right));
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function formDataToTwilioFields(formData: FormData): SmsWebhookFields {
  const fields: SmsWebhookFields = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") fields[key] = value;
  }
  return fields;
}

export function normalizeTwilioInboundSms(fields: SmsWebhookFields): InboundMessageCommand {
  const accountSid = requiredField(fields, "AccountSid");
  const messageSid = requiredField(fields, "MessageSid");
  const fromAddress = requiredField(fields, "From");
  const toAddress = requiredField(fields, "To");
  const body = requiredField(fields, "Body");

  return {
    channel: "sms",
    providerKey: "twilio",
    providerAccountReference: accountSid,
    externalEventId: messageSid,
    providerMessageId: messageSid,
    fromAddress,
    toAddress,
    body,
    payloadDigest: payloadDigest(fields),
    sanitizedPayload: {
      account_sid: accountSid,
      message_sid: messageSid,
      from: fromAddress,
      to: toAddress,
      num_media: fields.NumMedia ?? "0"
    }
  };
}

export function normalizeTwilioDeliveryReceipt(fields: SmsWebhookFields): DeliveryReceiptCommand | null {
  const accountSid = requiredField(fields, "AccountSid");
  const messageSid = requiredField(fields, "MessageSid");
  const rawStatus = requiredField(fields, "MessageStatus");
  const statusMap: Record<string, DeliveryReceiptCommand["status"]> = {
    accepted: "submitted",
    queued: "submitted",
    sending: "submitted",
    sent: "sent",
    delivered: "delivered",
    undelivered: "undelivered",
    failed: "failed",
    canceled: "cancelled"
  };
  const status = statusMap[rawStatus];
  if (!status) return null;

  return {
    channel: "sms",
    providerKey: "twilio",
    providerAccountReference: accountSid,
    externalEventId: `${messageSid}:${rawStatus}:${fields.ErrorCode ?? ""}`,
    providerMessageId: messageSid,
    status,
    payloadDigest: payloadDigest(fields),
    errorCode: fields.ErrorCode || undefined,
    errorDetail: fields.ErrorMessage || undefined,
    sanitizedPayload: {
      account_sid: accountSid,
      message_sid: messageSid,
      message_status: rawStatus,
      error_code: fields.ErrorCode ?? null
    }
  };
}
