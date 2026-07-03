import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

// Admin-only, cross-tenant inspection for a single location. Always scoped by an
// explicit locationId/conversationId argument (never a "current workspace"), and
// always read through the service-role client — RLS on these tables only covers
// platform_admin/operations (can_access_location), not the support role, which
// communication_manage also grants access to.
export async function getAdminLocationCommunicationOverview(locationId: string) {
  const supabase = createAdminClient();
  const locationResult = await supabase
    .from("locations")
    .select("id,name,organization_id")
    .eq("id", locationId)
    .maybeSingle();
  if (locationResult.error) throw locationResult.error;
  const location = locationResult.data;

  const [orgResult, endpointsResult, conversationsResult] = await Promise.all([
    location
      ? supabase.from("organizations").select("name").eq("id", location.organization_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("communication_endpoints")
      .select("id,channel,status,provider_key,provider_account_reference,normalized_address,display_name,capabilities,created_at")
      .eq("location_id", locationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("conversations")
      .select("id,customer_name,customer_phone,status,summary,last_activity_at,unread_count")
      .eq("location_id", locationId)
      .eq("channel", "sms")
      .order("last_activity_at", { ascending: false })
      .limit(50)
  ]);
  if (orgResult.error) throw orgResult.error;
  if (endpointsResult.error) throw endpointsResult.error;
  if (conversationsResult.error) throw conversationsResult.error;

  return {
    location,
    organizationName: orgResult.data?.name ?? null,
    endpoints: endpointsResult.data ?? [],
    conversations: conversationsResult.data ?? []
  };
}

// Messages, delivery attempts, provider events, and outbox status for one conversation —
// the provider-internal detail customers never see in the Communication Hub UI.
export async function getAdminConversationInspection(conversationId: string) {
  const supabase = createAdminClient();
  const conversationResult = await supabase
    .from("conversations")
    .select("id,location_id,organization_id,customer_name,customer_phone,status,summary,last_activity_at,communication_endpoint_id")
    .eq("id", conversationId)
    .maybeSingle();
  if (conversationResult.error) throw conversationResult.error;
  const conversation = conversationResult.data;
  if (!conversation) return null;

  const [messagesResult, providerEventsResult] = await Promise.all([
    supabase
      .from("messages")
      .select("id,direction,sender_type,body,status,occurred_at,provider_event_id")
      .eq("conversation_id", conversationId)
      .order("occurred_at", { ascending: true }),
    conversation.communication_endpoint_id
      ? supabase
          .from("provider_events")
          .select("id,event_type,status,received_at,processed_at,last_error,attempt_count")
          .eq("communication_endpoint_id", conversation.communication_endpoint_id)
          .order("received_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [], error: null })
  ]);
  if (messagesResult.error) throw messagesResult.error;
  if (providerEventsResult.error) throw providerEventsResult.error;

  const messageIds = (messagesResult.data ?? []).map((message) => message.id);
  const [deliveryResult, outboxResult] = await Promise.all([
    messageIds.length
      ? supabase
          .from("delivery_attempts")
          .select("id,message_id,status,attempt_number,provider_message_id,error_code,error_category,error_detail,submitted_at,delivered_at,failed_at")
          .in("message_id", messageIds)
          .order("attempt_number", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    messageIds.length
      ? supabase
          .from("communication_outbox")
          .select("id,aggregate_id,status,attempt_count,max_attempts,last_error,available_at")
          .eq("aggregate_type", "message")
          .in("aggregate_id", messageIds)
      : Promise.resolve({ data: [], error: null })
  ]);
  if (deliveryResult.error) throw deliveryResult.error;
  if (outboxResult.error) throw outboxResult.error;

  const deliveryByMessage = new Map<string, NonNullable<typeof deliveryResult.data>[number][]>();
  for (const attempt of deliveryResult.data ?? []) {
    const list = deliveryByMessage.get(attempt.message_id) ?? [];
    list.push(attempt);
    deliveryByMessage.set(attempt.message_id, list);
  }
  const outboxByMessage = new Map((outboxResult.data ?? []).map((item) => [item.aggregate_id, item]));

  return {
    conversation,
    messages: (messagesResult.data ?? []).map((message) => ({
      ...message,
      deliveryAttempts: deliveryByMessage.get(message.id) ?? [],
      outbox: outboxByMessage.get(message.id) ?? null
    })),
    providerEvents: providerEventsResult.data ?? []
  };
}
