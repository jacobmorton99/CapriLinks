"use server";

import { randomUUID, createHash } from "node:crypto";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ingestInboundMessage } from "@/lib/communications/service";
import type { Database } from "@/lib/supabase/database.types";

type EndpointStatus = Database["public"]["Enums"]["communication_endpoint_status"];
type EndpointChannel = Database["public"]["Enums"]["conversation_channel"];

import type { AdminCommunicationActionState } from "./admin-communication-types";
export type { AdminCommunicationActionState } from "./admin-communication-types";

export async function provisionCommunicationEndpointAction(
  _previousState: AdminCommunicationActionState,
  formData: FormData
): Promise<AdminCommunicationActionState> {
  const locationId = String(formData.get("location_id") ?? "");
  const address = String(formData.get("address") ?? "").trim();
  const providerKey = String(formData.get("provider_key") ?? "").trim();
  const accountReference = String(formData.get("account_reference") ?? "").trim();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const mode = String(formData.get("mode") ?? "manual");
  const channelInput = String(formData.get("channel") ?? "sms");
  const channel: EndpointChannel = channelInput === "phone" ? "phone" : "sms";

  if (!locationId) return { message: "Select a location.", error: true };
  if (!address) return { message: "Endpoint address is required.", error: true };
  if (!providerKey) return { message: "Provider key is required.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_create_communication_endpoint", {
    target_location_id: locationId,
    endpoint_channel: channel,
    endpoint_address: address,
    endpoint_provider_key: providerKey,
    endpoint_provider_account_reference: accountReference || null,
    endpoint_display_name: displayName || null,
    endpoint_mode: mode,
    endpoint_status: "active"
  });

  if (error) {
    if (error.code === "23505") {
      return { message: "An endpoint already exists for this address and provider combination.", error: true };
    }
    return { message: error.message, error: true };
  }

  revalidatePath("/admin/communications");
  return { message: "Endpoint provisioned.", error: false };
}

export async function updateCommunicationEndpointStatusAction(
  _previousState: AdminCommunicationActionState,
  formData: FormData
): Promise<AdminCommunicationActionState> {
  const endpointId = String(formData.get("endpoint_id") ?? "");
  const status = String(formData.get("status") ?? "") as EndpointStatus;
  if (!endpointId || !status) return { message: "Endpoint and status are required.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_communication_endpoint_status", {
    target_endpoint_id: endpointId,
    new_status: status
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/admin/communications");
  return { message: "Endpoint status updated.", error: false };
}

// Simulates a real inbound SMS through the exact same ingestion path Twilio webhooks
// use (lib/communications/service.ts -> ingest_inbound_sms). No outbound dispatch is
// ever triggered by this path, so no live SMS can be sent as a side effect.
export async function sendTestInboundMessageAction(
  _previousState: AdminCommunicationActionState,
  formData: FormData
): Promise<AdminCommunicationActionState> {
  const locationId = String(formData.get("location_id") ?? "");
  const fromAddress = String(formData.get("from_address") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!locationId || !fromAddress || !body) {
    return { message: "Location, sender number, and message body are required.", error: true };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Authentication required.", error: true };

  const { data: allowed, error: capabilityError } = await supabase.rpc("has_admin_capability", {
    required_capability: "communication_manage"
  });
  if (capabilityError || !allowed) {
    return { message: "Communication management access is required.", error: true };
  }

  const admin = createAdminClient();
  const { data: endpoint, error: endpointError } = await admin
    .from("communication_endpoints")
    .select("provider_key,provider_account_reference,normalized_address")
    .eq("location_id", locationId)
    .eq("channel", "sms")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (endpointError) return { message: endpointError.message, error: true };
  if (!endpoint || !endpoint.provider_account_reference) {
    return { message: "An active SMS endpoint with a provider account reference is required before sending a test message.", error: true };
  }

  const externalEventId = `admin-test-${randomUUID()}`;
  const payloadDigest = createHash("sha256").update(`${externalEventId}:${fromAddress}:${body}`).digest("hex");

  try {
    await ingestInboundMessage({
      channel: "sms",
      providerKey: endpoint.provider_key,
      providerAccountReference: endpoint.provider_account_reference,
      externalEventId,
      providerMessageId: externalEventId,
      fromAddress,
      toAddress: endpoint.normalized_address,
      body,
      payloadDigest,
      sanitizedPayload: { source: "admin_manual_test", actor_user_id: user.id }
    });
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Failed to create test message.", error: true };
  }

  revalidatePath(`/admin/communications/${locationId}`);
  return { message: "Test inbound message created. It will appear in the conversation inbox like a real message.", error: false };
}
