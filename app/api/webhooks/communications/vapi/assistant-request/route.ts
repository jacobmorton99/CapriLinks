import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { verifyVapiSignature, isVapiTimestampFresh } from "@/lib/communications/providers/vapi-signature.mjs";
import { extractAssistantRequestFields, extractMessageType } from "@/lib/ai-voice/parse-webhook.mjs";
import { handleVapiAssistantRequest, getFallbackAssistantConfig, processVapiCallEvent } from "@/lib/ai-voice/inbound-call";

// TODO(verify-live): confirm these header names against the actual
// configured Vapi credential (Bearer/OAuth2/HMAC are all valid choices in
// Vapi's dashboard — this route assumes HMAC-SHA256 with a signature header
// plus an optional timestamp header, per the 2026-07-10 architecture
// review's recommendation, but Vapi's own docs describe the header name as
// configurable per credential, not fixed). One real test call against a
// logging-only version of this route should be used to confirm before this
// route carries real traffic.
const VAPI_SIGNATURE_HEADER = "x-vapi-signature";
const VAPI_TIMESTAMP_HEADER = "x-vapi-timestamp";

// Pilot-scope, feature-flagged per docs/communications-future-channel-roadmap.md's
// 2026-07-10 narrow override — not general customer traffic. Isolated from
// the SMS ingestion path (ingestInboundMessage/app/api/webhooks/communications/{twilio,telnyx}
// are untouched by this route).
export async function POST(request: Request) {
  if (process.env.VAPI_VOICE_PILOT_ENABLED !== "true") {
    return NextResponse.json({ error: "Voice pilot is not enabled" }, { status: 404 });
  }

  const rawBody = await request.text();
  const secret = process.env.VAPI_WEBHOOK_SECRET;
  const signature = request.headers.get(VAPI_SIGNATURE_HEADER);
  if (!secret || !verifyVapiSignature(secret, rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }

  const timestampHeader = request.headers.get(VAPI_TIMESTAMP_HEADER);
  if (timestampHeader && !isVapiTimestampFresh(timestampHeader)) {
    return NextResponse.json({ error: "Stale webhook timestamp" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const payloadDigest = createHash("sha256").update(rawBody).digest("hex");
  const providerKey = "vapi";
  const providerAccountReference = process.env.VAPI_ACCOUNT_REFERENCE || "default";
  const messageType = extractMessageType(body);

  if (messageType === "assistant-request") {
    const fields = extractAssistantRequestFields(body);
    if (!fields) {
      // Payload didn't match any known field path — capture it for
      // inspection (see parse-webhook.mjs's verify-live TODO) and answer
      // safely rather than failing the call.
      await processVapiCallEvent({
        providerKey,
        providerAccountReference,
        externalEventId: payloadDigest,
        eventType: "call.assistant_request.unparsed",
        payloadDigest,
        sanitizedPayload: body as Record<string, unknown>
      });
      return NextResponse.json(getFallbackAssistantConfig());
    }

    const outcome = await handleVapiAssistantRequest({
      providerKey,
      providerAccountReference,
      externalEventId: fields.callId,
      providerCallId: fields.callId,
      fromAddress: fields.fromNumber,
      toAddress: fields.toNumber,
      payloadDigest,
      sanitizedPayload: { call_id: fields.callId, from: fields.fromNumber, to: fields.toNumber, phone_number_id: fields.phoneNumberId }
    });

    if (outcome.kind === "assistant") return NextResponse.json(outcome.body);
    return NextResponse.json(getFallbackAssistantConfig());
  }

  // Any other server message (end-of-call-report, status-update, etc.) —
  // deliberately minimal for this pilot slice, see processVapiCallEvent's
  // own comment for why full conversation/lead wiring isn't built yet.
  await processVapiCallEvent({
    providerKey,
    providerAccountReference,
    externalEventId: payloadDigest,
    eventType: messageType ? `call.${messageType}` : "call.unknown_event",
    payloadDigest,
    sanitizedPayload: body as Record<string, unknown>
  });
  return NextResponse.json({ received: true });
}
