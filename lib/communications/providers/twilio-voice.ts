import "server-only";

import { createHash } from "node:crypto";

import type { MissedCallCommand } from "./contracts";

export type TwilioVoiceWebhookFields = Record<string, string>;

function requiredField(fields: TwilioVoiceWebhookFields, name: string) {
  const value = fields[name]?.trim();
  if (!value) throw new Error(`Twilio voice field ${name} is required`);
  return value;
}

function payloadDigest(fields: TwilioVoiceWebhookFields) {
  const normalized = Object.entries(fields).sort(([left], [right]) => left.localeCompare(right));
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

// Every hit to this webhook is treated as a missed call for MVP purposes — the
// number only ever receives calls the business itself did not answer (routed
// here by the business's own no-answer/busy forwarding), so there is no
// "answered vs. missed" branching to detect.
export function normalizeTwilioMissedCall(fields: TwilioVoiceWebhookFields): MissedCallCommand {
  const accountSid = requiredField(fields, "AccountSid");
  const callSid = requiredField(fields, "CallSid");
  const fromAddress = requiredField(fields, "From");
  const toAddress = requiredField(fields, "To");

  return {
    providerKey: "twilio",
    providerAccountReference: accountSid,
    externalEventId: callSid,
    providerCallId: callSid,
    fromAddress,
    toAddress,
    callStatus: fields.CallStatus ?? "unknown",
    payloadDigest: payloadDigest(fields),
    sanitizedPayload: {
      account_sid: accountSid,
      call_sid: callSid,
      from: fromAddress,
      to: toAddress,
      call_status: fields.CallStatus ?? "unknown"
    }
  };
}

export const MISSED_CALL_TWIML =
  "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response><Say>Sorry we missed your call. We'll send you a text shortly. Thank you.</Say><Hangup/></Response>";
