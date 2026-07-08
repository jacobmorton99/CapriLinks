import "server-only";

import { canAssignConversations, canReplyToCommunications } from "@/lib/auth/permissions";
import { evaluateSmsOutboundPolicy, getSmsOutboundMode, parseSmsTestAllowlist } from "@/lib/communications/outbound-policy.mjs";
import { getPortalQueryContext } from "@/lib/portal/context";
import { createPortalPage, decodePortalCursor, keysetFilter, normalizePageSize } from "@/lib/portal/pagination";

export const communicationInboxFilters = [
  "all",
  "unread",
  "needs_reply",
  "follow_up",
  "handled_closed",
  "assigned_to_me"
] as const;

export type CommunicationInboxFilter = (typeof communicationInboxFilters)[number];

function normalizeFilter(value?: string): CommunicationInboxFilter {
  return communicationInboxFilters.includes(value as CommunicationInboxFilter)
    ? value as CommunicationInboxFilter
    : "all";
}

function normalizeSearch(value?: string) {
  return (value ?? "").trim().slice(0, 100).replace(/[,%_()]/g, " ").replace(/\s+/g, " ");
}

function asCapabilities(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function getCommunicationHubView(input: {
  selectedConversationId?: string;
  conversationCursor?: string;
  pageSize?: string;
  filter?: string;
  search?: string;
}) {
  const { workspace, user, supabase } = await getPortalQueryContext();
  const pageSize = normalizePageSize(input.pageSize);
  const cursor = decodePortalCursor(input.conversationCursor);
  const filter = normalizeFilter(input.filter);
  const search = normalizeSearch(input.search);
  const canReply = canReplyToCommunications(workspace.role);
  const canAssign = canAssignConversations(workspace.role);

  const [{ data: entitled, error: entitlementError }, { data: locationEndpoints, error: endpointListError }] = await Promise.all([
    supabase.rpc("has_active_communication_entitlement", { target_location_id: workspace.locationId }),
    supabase
      .from("communication_endpoints")
      .select("id,status")
      .eq("location_id", workspace.locationId)
      .eq("channel", "sms")
  ]);
  if (entitlementError) throw entitlementError;
  if (endpointListError) throw endpointListError;

  const base = {
    workspace,
    userId: user.id,
    filter,
    search,
    canReply,
    canAssign,
    runtimeAvailable: Boolean(locationEndpoints?.length),
    hasActiveEndpoint: Boolean(locationEndpoints?.some((endpoint) => endpoint.status === "active"))
  };

  if (!entitled) {
    return {
      ...base,
      entitled: false as const,
      conversationPage: { items: [], nextCursor: null, pageSize },
      selectedConversation: null,
      selectedConversationMissing: false,
      messages: [],
      contactContext: null,
      assignableMembers: [],
      outboundPolicy: { mode: getSmsOutboundMode(), allowed: false, reason: "Communication Hub entitlement is not active" }
    };
  }

  let conversationQuery = supabase
    .from("conversations")
    .select("id,contact_id,communication_endpoint_id,customer_name,customer_phone,channel,status,summary,last_activity_at,unread_count,assigned_to,closed_at")
    .eq("location_id", workspace.locationId)
    .in("channel", ["sms", "phone"])
    .order("last_activity_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);

  if (cursor) conversationQuery = conversationQuery.or(keysetFilter("last_activity_at", cursor));
  if (search) {
    const pattern = `%${search}%`;
    conversationQuery = conversationQuery.or(`customer_name.ilike.${pattern},customer_phone.ilike.${pattern},summary.ilike.${pattern}`);
  }
  if (filter === "unread") conversationQuery = conversationQuery.gt("unread_count", 0);
  if (filter === "needs_reply") conversationQuery = conversationQuery.eq("status", "needs_reply");
  if (filter === "follow_up") conversationQuery = conversationQuery.eq("status", "follow_up");
  if (filter === "handled_closed") conversationQuery = conversationQuery.in("status", ["handled", "closed"]);
  if (filter === "assigned_to_me") conversationQuery = conversationQuery.eq("assigned_to", user.id);

  const { data: conversations, error: conversationsError } = await conversationQuery;
  if (conversationsError) throw conversationsError;

  const conversationPage = createPortalPage(conversations ?? [], pageSize, (conversation) => conversation.last_activity_at);
  let selectedConversation: (typeof conversationPage.items)[number] | null = conversationPage.items[0] ?? null;
  let selectedConversationMissing = false;

  if (input.selectedConversationId) {
    const selectedResult = await supabase
      .from("conversations")
      .select("id,contact_id,communication_endpoint_id,customer_name,customer_phone,channel,status,summary,last_activity_at,unread_count,assigned_to,closed_at")
      .eq("id", input.selectedConversationId)
      .eq("location_id", workspace.locationId)
      .in("channel", ["sms", "phone"])
      .maybeSingle();
    if (selectedResult.error) throw selectedResult.error;
    selectedConversation = selectedResult.data;
    selectedConversationMissing = !selectedResult.data;
  }

  if (!selectedConversation) {
    return {
      ...base,
      entitled: true as const,
      conversationPage,
      selectedConversation: null,
      selectedConversationMissing,
      messages: [],
      contactContext: null,
      assignableMembers: [],
      outboundPolicy: { mode: getSmsOutboundMode(), allowed: false, reason: "Select a conversation to reply" }
    };
  }

  // Missed-call (phone-channel) conversations are informational for MVP —
  // replying always means sending an SMS, and a missed-call thread has no SMS
  // endpoint of its own (see ingest_missed_call, which puts the automated
  // follow-up on the contact's separate SMS conversation instead). Skip the
  // SMS reply-eligibility machinery entirely rather than evaluating it against
  // the wrong (phone) endpoint.
  if (selectedConversation.channel === "phone") {
    const [messagesResult, contactResult, membersResult] = await Promise.all([
      supabase
        .from("messages")
        .select("id,direction,sender_type,body,status,occurred_at")
        .eq("location_id", workspace.locationId)
        .eq("conversation_id", selectedConversation.id)
        .order("occurred_at", { ascending: true })
        .order("id", { ascending: true }),
      supabase
        .from("contacts")
        .select("id,display_name,status,timezone,metadata")
        .eq("id", selectedConversation.contact_id)
        .eq("location_id", workspace.locationId)
        .single(),
      canAssign
        ? supabase.rpc("list_assignable_communication_members", { target_location_id: workspace.locationId })
        : Promise.resolve({ data: [], error: null })
    ]);
    for (const result of [messagesResult, contactResult, membersResult]) {
      if (result.error) throw result.error;
    }
    return {
      ...base,
      entitled: true as const,
      conversationPage,
      selectedConversation,
      selectedConversationMissing,
      messages: (messagesResult.data ?? []).map((message) => ({ ...message, deliveryAttempt: null })),
      contactContext: { contact: contactResult.data, identity: null, consents: [] },
      assignableMembers: membersResult.data ?? [],
      outboundPolicy: {
        mode: getSmsOutboundMode(),
        allowed: false,
        reason: "Missed-call events don't support direct replies here — reply from the customer's SMS conversation instead"
      }
    };
  }

  const [messagesResult, contactResult, identityResult, endpointResult, membersResult, deliveryResult] = await Promise.all([
    supabase
      .from("messages")
      .select("id,direction,sender_type,body,status,occurred_at")
      .eq("location_id", workspace.locationId)
      .eq("conversation_id", selectedConversation.id)
      .order("occurred_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("contacts")
      .select("id,display_name,status,timezone,metadata")
      .eq("id", selectedConversation.contact_id)
      .eq("location_id", workspace.locationId)
      .single(),
    supabase
      .from("contact_channel_identities")
      .select("id,display_address,normalized_address,verified_at")
      .eq("contact_id", selectedConversation.contact_id)
      .eq("location_id", workspace.locationId)
      .eq("channel", "sms")
      .eq("is_primary", true)
      .maybeSingle(),
    selectedConversation.communication_endpoint_id
      ? supabase
          .from("communication_endpoints")
          .select("id,status,capabilities,activated_service_id")
          .eq("id", selectedConversation.communication_endpoint_id)
          .eq("location_id", workspace.locationId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    canAssign
      ? supabase.rpc("list_assignable_communication_members", { target_location_id: workspace.locationId })
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("get_conversation_delivery_attempts", { target_conversation_id: selectedConversation.id })
  ]);

  for (const result of [messagesResult, contactResult, identityResult, endpointResult, membersResult, deliveryResult]) {
    if (result.error) throw result.error;
  }

  const identity = identityResult.data;
  const endpoint = endpointResult.data;
  const [{ data: consents, error: consentError }, { data: activatedService, error: serviceError }] = await Promise.all([
    identity
      ? supabase
          .from("communication_consents")
          .select("purpose,status,source,effective_at,expires_at")
          .eq("contact_channel_identity_id", identity.id)
          .is("superseded_at", null)
          .order("effective_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    endpoint
      ? supabase.from("activated_services").select("status").eq("id", endpoint.activated_service_id).maybeSingle()
      : Promise.resolve({ data: null, error: null })
  ]);
  if (consentError) throw consentError;
  if (serviceError) throw serviceError;

  const transactionalConsent = consents?.find((consent) => consent.purpose === "transactional");
  const consentAllowsReply = !transactionalConsent || !["denied", "opted_out"].includes(transactionalConsent.status);
  const mode = getSmsOutboundMode();
  const evaluatedPolicy = evaluateSmsOutboundPolicy({
    mode,
    recipient: identity?.normalized_address ?? "",
    endpointStatus: endpoint?.status ?? "unavailable",
    endpointCapabilities: asCapabilities(endpoint?.capabilities),
    serviceActive: activatedService?.status === "active",
    entitled: true,
    testAllowlist: parseSmsTestAllowlist()
  });
  const outboundPolicy = {
    mode,
    allowed: canReply && consentAllowsReply && evaluatedPolicy.allowed,
    reason: !canReply
      ? "Your role cannot reply to conversations"
      : !consentAllowsReply
        ? "This contact has opted out of transactional SMS"
        : evaluatedPolicy.reason
  };

  type DeliveryAttempt = NonNullable<typeof deliveryResult.data>[number];
  const latestDeliveryByMessage = new Map<string, DeliveryAttempt>();
  for (const attempt of deliveryResult.data ?? []) {
    if (!latestDeliveryByMessage.has(attempt.message_id)) latestDeliveryByMessage.set(attempt.message_id, attempt);
  }

  return {
    ...base,
    entitled: true as const,
    conversationPage,
    selectedConversation,
    selectedConversationMissing,
    messages: (messagesResult.data ?? []).map((message) => ({
      ...message,
      deliveryAttempt: latestDeliveryByMessage.get(message.id) ?? null
    })),
    contactContext: {
      contact: contactResult.data,
      identity,
      consents: consents ?? []
    },
    assignableMembers: membersResult.data ?? [],
    outboundPolicy
  };
}
