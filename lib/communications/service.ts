import "server-only";

import { randomUUID } from "node:crypto";

import type { DeliveryReceiptCommand, InboundMessageCommand, MissedCallCommand } from "@/lib/communications/providers/contracts";
import { ProviderDispatchError } from "@/lib/communications/providers/contracts";
import { resolveCommunicationProvider } from "@/lib/communications/providers/registry";
import {
  evaluateSmsOutboundPolicy,
  getSmsOutboundMode,
  parseSmsTestAllowlist
} from "@/lib/communications/outbound-policy.mjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { maybeAnswerInboundSmsWithAi } from "@/lib/ai-front-desk/inbound-answer";

export async function ingestInboundMessage(command: InboundMessageCommand) {
  const admin = createAdminClient();
  if (command.channel !== "sms") throw new Error("Inbound channel is not implemented");

  const { data, error } = await admin.rpc("ingest_inbound_sms", {
    provider_key: command.providerKey,
    provider_account_reference: command.providerAccountReference,
    external_event_id: command.externalEventId,
    provider_message_id: command.providerMessageId,
    from_address: command.fromAddress,
    to_address: command.toAddress,
    message_body: command.body,
    payload_digest: command.payloadDigest,
    sanitized_payload: command.sanitizedPayload
  });
  if (error) throw error;

  const result = data as {
    duplicate?: boolean;
    conversation_id?: string;
    is_consent_keyword?: boolean;
  } | null;

  // AI Front Desk routing (Pro-tier only) is entirely additive and best-effort:
  // a duplicate delivery is already handled, and any failure here must never
  // break inbound SMS ingestion — the message/conversation/notification above
  // are already committed regardless of what happens next.
  if (result && result.duplicate !== true && result.conversation_id) {
    try {
      const { data: conversation } = await admin
        .from("conversations")
        .select("organization_id,location_id")
        .eq("id", result.conversation_id)
        .maybeSingle();
      if (conversation) {
        await maybeAnswerInboundSmsWithAi(admin, {
          conversationId: result.conversation_id,
          organizationId: conversation.organization_id,
          locationId: conversation.location_id,
          messageBody: command.body,
          isConsentKeyword: result.is_consent_keyword === true
        });
      }
    } catch {
      // Never let AI Front Desk routing failures surface to the webhook caller.
    }
  }

  return data;
}

// Missed-call MVP: every hit to the Twilio voice webhook is ingested here.
// The RPC logs the call, resolves/reuses the contact and phone-channel
// conversation, and — separately, gated on transactional consent — enqueues
// an automated SMS follow-up through the same communication_outbox pipeline
// normal SMS replies use, so outbound mode / A2P gating apply unchanged.
export async function ingestMissedCall(command: MissedCallCommand) {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("ingest_missed_call", {
    provider_key: command.providerKey,
    provider_account_reference: command.providerAccountReference,
    external_event_id: command.externalEventId,
    provider_call_id: command.providerCallId,
    from_address: command.fromAddress,
    to_address: command.toAddress,
    call_status: command.callStatus,
    payload_digest: command.payloadDigest,
    sanitized_payload: command.sanitizedPayload
  });
  if (error) throw error;
  return data;
}

export async function queueHumanSmsReply(conversationId: string, body: string) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Authentication required");

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("queue_sms_reply", {
    target_conversation_id: conversationId,
    message_body: body,
    actor_user_id: authData.user.id,
    outbound_mode: getSmsOutboundMode(),
    allowed_recipients: parseSmsTestAllowlist()
  });
  if (error) throw error;
  return data;
}

export async function applyDeliveryReceipt(command: DeliveryReceiptCommand) {
  if (command.channel !== "sms") throw new Error("Delivery receipt channel is not implemented");
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("apply_sms_delivery_receipt", {
    provider_key: command.providerKey,
    provider_account_reference: command.providerAccountReference,
    external_event_id: command.externalEventId,
    provider_message_id: command.providerMessageId,
    delivery_status: command.status,
    payload_digest: command.payloadDigest,
    error_code: command.errorCode,
    error_detail: command.errorDetail,
    sanitized_payload: command.sanitizedPayload
  });
  if (error) throw error;
  return data;
}

export async function processCommunicationOutbox(batchSize = 10) {
  const outboundMode = getSmsOutboundMode();
  if (outboundMode === "disabled") return [];

  const testAllowlist = parseSmsTestAllowlist();
  const admin = createAdminClient();
  const workerId = `communications-${randomUUID()}`;
  const { data: jobs, error: claimError } = await admin.rpc("claim_sms_communication_outbox", {
    worker_id: workerId,
    outbound_mode: outboundMode,
    allowed_recipients: testAllowlist,
    batch_size: batchSize,
    lease_seconds: 90
  });
  if (claimError) throw claimError;

  const results = [];
  for (const job of jobs ?? []) {
    try {
      if (job.event_type !== "message.send_requested") throw new Error(`Unsupported outbox event ${job.event_type}`);
      const payloadMessageId = job.payload && typeof job.payload === "object" && !Array.isArray(job.payload)
        ? job.payload.message_id
        : undefined;
      const messageId = typeof payloadMessageId === "string" ? payloadMessageId : job.aggregate_id;
      const { data: message, error: messageError } = await admin
        .from("messages")
        .select("id,organization_id,location_id,communication_endpoint_id,contact_channel_identity_id,channel,body")
        .eq("id", messageId)
        .single();
      if (messageError) throw messageError;

      const [endpointResult, identityResult, attemptResult] = await Promise.all([
        admin.from("communication_endpoints").select("normalized_address,provider_key,provider_account_reference,channel,status,capabilities,activated_service_id").eq("id", message.communication_endpoint_id!).single(),
        admin.from("contact_channel_identities").select("normalized_address").eq("id", message.contact_channel_identity_id).single(),
        admin.from("delivery_attempts").select("attempt_number").eq("message_id", message.id).order("attempt_number", { ascending: false }).limit(1).maybeSingle()
      ]);
      if (endpointResult.error) throw endpointResult.error;
      if (identityResult.error) throw identityResult.error;
      if (attemptResult.error) throw attemptResult.error;
      const endpoint = endpointResult.data;
      if (endpoint.status !== "active" || !endpoint.provider_account_reference || endpoint.channel !== message.channel) {
        throw new Error("Message does not have an active channel-consistent provider endpoint");
      }
      if (!message.body) throw new Error("Outbound adapter does not yet support a message without text content");

      const [serviceResult, entitlementResult] = await Promise.all([
        admin.from("activated_services").select("status").eq("id", endpoint.activated_service_id).single(),
        admin.rpc("has_active_communication_entitlement", { target_location_id: message.location_id })
      ]);
      if (serviceResult.error) throw serviceResult.error;
      if (entitlementResult.error) throw entitlementResult.error;
      const policy = evaluateSmsOutboundPolicy({
        mode: outboundMode,
        recipient: identityResult.data.normalized_address,
        endpointStatus: endpoint.status,
        endpointCapabilities: endpoint.capabilities as Record<string, unknown>,
        serviceActive: serviceResult.data.status === "active",
        entitled: entitlementResult.data === true,
        testAllowlist
      });
      if (!policy.allowed) throw new Error(policy.reason);

      const attemptNumber = (attemptResult.data?.attempt_number ?? 0) + 1;
      const { data: attempt, error: attemptError } = await admin.from("delivery_attempts").insert({
        organization_id: message.organization_id,
        location_id: message.location_id,
        message_id: message.id,
        communication_endpoint_id: message.communication_endpoint_id!,
        provider_key: endpoint.provider_key,
        attempt_number: attemptNumber,
        status: "queued"
      }).select("id").single();
      if (attemptError) throw attemptError;

      const provider = resolveCommunicationProvider(
        endpoint.provider_key,
        endpoint.channel,
        endpoint.provider_account_reference
      );

      try {
        const sent = await provider.sendMessage({
          channel: endpoint.channel,
          fromAddress: endpoint.normalized_address,
          toAddress: identityResult.data.normalized_address,
          body: message.body
        });
        const now = new Date().toISOString();
        const { error: deliveryError } = await admin.from("delivery_attempts").update({
          provider_message_id: sent.providerMessageId,
          status: sent.status,
          submitted_at: now,
          sent_at: sent.status === "sent" ? now : null
        }).eq("id", attempt.id);
        if (deliveryError) throw deliveryError;
        const { error: messageUpdateError } = await admin.from("messages").update({ status: "sent" }).eq("id", message.id);
        if (messageUpdateError) throw messageUpdateError;
        const { error: completeError } = await admin.rpc("complete_communication_outbox", {
          outbox_id: job.id,
          worker_id: workerId
        });
        if (completeError) throw completeError;
        results.push({ outboxId: job.id, status: "processed", providerMessageId: sent.providerMessageId });
      } catch (error) {
        const providerError = error instanceof ProviderDispatchError ? error : null;
        const category = providerError?.category ?? "permanent";
        const detail = error instanceof Error ? error.message : "Unknown SMS delivery failure";
        await admin.from("delivery_attempts").update({
          status: "failed",
          error_code: providerError?.code,
          error_category: category,
          error_detail: detail,
          failed_at: new Date().toISOString()
        }).eq("id", attempt.id);

        if (category === "retryable") {
          const { error: failError } = await admin.rpc("fail_communication_outbox", {
            outbox_id: job.id,
            worker_id: workerId,
            error_detail: detail
          });
          if (failError) throw failError;
          results.push({ outboxId: job.id, status: "retry_scheduled" });
        } else {
          await admin.from("messages").update({ status: "failed" }).eq("id", message.id);
          const { error: quarantineError } = await admin.rpc("quarantine_communication_outbox", {
            outbox_id: job.id,
            worker_id: workerId,
            error_category: category,
            error_detail: detail
          });
          if (quarantineError) throw quarantineError;
          results.push({ outboxId: job.id, status: "quarantined" });
        }
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown outbox processing failure";
      const { error: quarantineError } = await admin.rpc("quarantine_communication_outbox", {
        outbox_id: job.id,
        worker_id: workerId,
        error_category: "runtime_contract",
        error_detail: detail
      });
      if (quarantineError) throw quarantineError;
      results.push({ outboxId: job.id, status: "quarantined" });
    }
  }
  return results;
}
