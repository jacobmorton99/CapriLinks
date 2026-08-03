import "server-only";

import { getPortalQueryContext } from "@/lib/portal/context";

export async function getDashboardData() {
  const { supabase, workspace, user } = await getPortalQueryContext();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    profileResult,
    activationResult,
    servicesResult,
    conversationCountResult,
    newLeadCountResult,
    openTaskCountResult,
    unreviewedNotificationCountResult,
    attentionTasksResult,
    conversationsResult,
    leadsResult,
    endpointResult,
    phoneRoutingResult
  ] = await Promise.all([
    supabase.from("business_ai_profiles").select("id,business_name,status,profile_strength,profile_health,current_revision_id,approved_revision_id").eq("location_id", workspace.locationId).maybeSingle(),
    supabase.from("managed_activations").select("status,go_live_at").eq("location_id", workspace.locationId).maybeSingle(),
    supabase.from("activated_services").select("id,service_type,status,activated_at").eq("location_id", workspace.locationId).order("service_type"),
    supabase.from("conversations").select("id", { count: "exact", head: true }).eq("location_id", workspace.locationId).gte("created_at", today.toISOString()),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("location_id", workspace.locationId).eq("stage", "new"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("location_id", workspace.locationId).in("status", ["open", "in_progress"]),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("location_id", workspace.locationId).or(`recipient_user_id.is.null,recipient_user_id.eq.${user.id}`).is("reviewed_at", null),
    supabase.from("tasks").select("id,title,owner_label,due_at,priority,status").eq("location_id", workspace.locationId).in("status", ["open", "in_progress"]).order("priority", { ascending: false }).order("due_at", { ascending: true, nullsFirst: false }).limit(3),
    supabase.from("conversations").select("id,customer_name,channel,status,summary,last_activity_at").eq("location_id", workspace.locationId).order("last_activity_at", { ascending: false }).limit(5),
    supabase.from("leads").select("id,name,source,stage,estimated_value,next_step,updated_at").eq("location_id", workspace.locationId).order("updated_at", { ascending: false }).limit(5),
    supabase.from("communication_endpoints").select("id,status,normalized_address,provider_key").eq("location_id", workspace.locationId).eq("channel", "phone").order("status", { ascending: true }).limit(5),
    supabase.from("phone_routing_setups").select("status,instruction_version,environment_type,destination_endpoint_id").eq("location_id", workspace.locationId).maybeSingle()
  ]);

  for (const result of [profileResult, activationResult, servicesResult, conversationCountResult, newLeadCountResult, openTaskCountResult, unreviewedNotificationCountResult, attentionTasksResult, conversationsResult, leadsResult, endpointResult, phoneRoutingResult]) {
    if (result.error) throw result.error;
  }
  const endpoint = phoneRoutingResult.data?.destination_endpoint_id
    ? endpointResult.data?.find(
        (item) => item.id === phoneRoutingResult.data?.destination_endpoint_id && item.status === "active"
      ) ?? null
    : null;

  return {
    workspace,
    profile: profileResult.data,
    activation: activationResult.data,
    services: servicesResult.data ?? [],
    metrics: {
      activationStatus: activationResult.data?.status ?? "not_started",
      conversationsToday: conversationCountResult.count ?? 0,
      newLeads: newLeadCountResult.count ?? 0,
      openTasks: openTaskCountResult.count ?? 0,
      unreviewedNotifications: unreviewedNotificationCountResult.count ?? 0
    },
    attentionTasks: attentionTasksResult.data ?? [],
    recentConversations: conversationsResult.data ?? [],
    recentLeads: leadsResult.data ?? [],
    endpoint,
    phoneRouting: phoneRoutingResult.data
      ? { ...phoneRoutingResult.data, destinationReady: Boolean(endpoint) }
      : null
  };
}
