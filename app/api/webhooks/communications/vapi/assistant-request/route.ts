import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { verifyVapiSignature, isVapiTimestampFresh } from "@/lib/communications/providers/vapi-signature.mjs";
import {
  classifyVapiCallFailure,
  extractAssistantRequestFields,
  extractCallEventFields,
  extractMessageType
} from "@/lib/ai-voice/parse-webhook.mjs";
import { handleVapiAssistantRequest, getFallbackAssistantConfig, processVapiCallEvent } from "@/lib/ai-voice/inbound-call";

// Confirmed 2026-07-10 directly from the credential configured in the Vapi
// dashboard: HMAC-SHA256, hex-encoded, no signature prefix, secret is plain
// text, signed payload is "{timestamp}.{rawBody}", timestamp is required
// (not optional). The header names below and the payload-signing format in
// vapi-signature.mjs must stay in sync — see that file for the full
// confirmed-settings list. Still unverified: the exact JSON field paths for
// call/phone-number identity inside the body (see parse-webhook.mjs).
const VAPI_SIGNATURE_HEADER = "x-signature";
const VAPI_TIMESTAMP_HEADER = "x-timestamp";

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
  const timestamp = request.headers.get(VAPI_TIMESTAMP_HEADER);

  if (!timestamp) {
    return NextResponse.json({ error: "Missing webhook timestamp" }, { status: 403 });
  }
  if (!secret || !verifyVapiSignature(secret, timestamp, rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }
  if (!isVapiTimestampFresh(timestamp)) {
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
      // inspection (see parse-webhook.mjs's verify-live TODO), but do not
      // answer a call whose receiving endpoint cannot be resolved.
      await processVapiCallEvent({
        providerKey,
        providerAccountReference,
        externalEventId: payloadDigest,
        eventType: "call.assistant_request.unparsed",
        payloadDigest,
        sanitizedPayload: body as Record<string, unknown>
      });
      return NextResponse.json({ error: "Invalid assistant request identity" }, { status: 400 });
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
    if (outcome.kind === "unavailable") {
      // Use the same generic 404 shape for missing routes and missing
      // entitlement. Do not disclose whether a customer/number exists, and
      // do not turn an unauthorized call into a live fallback assistant.
      return NextResponse.json({ error: "Voice assistant unavailable" }, { status: 404 });
    }
    return NextResponse.json(getFallbackAssistantConfig());
  }

  // End-of-call and lifecycle messages are normalized after assistant
  // selection so the dynamic-assistant response budget stays protected.
  const eventFields = extractCallEventFields(body);
  const failureCategory = classifyVapiCallFailure(eventFields?.endedReason ?? null);
  await processVapiCallEvent({
    providerKey,
    providerAccountReference,
    externalEventId: payloadDigest,
    eventType: messageType ?? "unknown_event",
    payloadDigest,
    sanitizedPayload: body as Record<string, unknown>,
    providerCallId: eventFields?.callId,
    transcript: eventFields?.transcript,
    summary: eventFields?.summary,
    structuredData: eventFields?.structuredData,
    failureCategory,
    failureSummary: failureCategory && eventFields?.endedReason
      ? `Vapi ended the call with: ${eventFields.endedReason}`
      : null
  });
  return NextResponse.json({ received: true });
}
