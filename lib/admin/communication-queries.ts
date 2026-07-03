import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export async function getAdminCommunicationLocations() {
  const supabase = createAdminClient();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [endpointsResult, locationsResult, orgsResult, conversationsResult, deadLetterResult, servicesResult] =
    await Promise.all([
      supabase
        .from("communication_endpoints")
        .select("id,location_id,organization_id,channel,status,provider_key")
        .order("created_at", { ascending: true }),
      supabase.from("locations").select("id,name,organization_id"),
      supabase.from("organizations").select("id,name"),
      supabase.from("conversations").select("location_id,last_activity_at").eq("channel", "sms").limit(5000),
      supabase
        .from("communication_outbox")
        .select("location_id")
        .in("status", ["failed", "dead_letter"])
        .limit(1000),
      supabase
        .from("activated_services")
        .select("location_id,status")
        .eq("service_type", "communication_hub")
    ]);

  if (endpointsResult.error) throw endpointsResult.error;
  if (locationsResult.error) throw locationsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (conversationsResult.error) throw conversationsResult.error;
  if (deadLetterResult.error) throw deadLetterResult.error;
  if (servicesResult.error) throw servicesResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locInfo  = new Map((locationsResult.data ?? []).map((l) => [l.id, { name: l.name, orgId: l.organization_id }]));

  const totalConvByLoc  = new Map<string, number>();
  const recentConvByLoc = new Map<string, number>();
  for (const conv of conversationsResult.data ?? []) {
    totalConvByLoc.set(conv.location_id, (totalConvByLoc.get(conv.location_id) ?? 0) + 1);
    if (conv.last_activity_at >= sevenDaysAgo) {
      recentConvByLoc.set(conv.location_id, (recentConvByLoc.get(conv.location_id) ?? 0) + 1);
    }
  }

  const deadLetterByLoc = new Map<string, number>();
  for (const item of deadLetterResult.data ?? []) {
    deadLetterByLoc.set(item.location_id, (deadLetterByLoc.get(item.location_id) ?? 0) + 1);
  }

  const serviceByLoc = new Map((servicesResult.data ?? []).map((s) => [s.location_id, s.status]));

  return (endpointsResult.data ?? []).map((endpoint) => {
    const loc           = locInfo.get(endpoint.location_id);
    const endpointActive = endpoint.status === "active";
    const serviceStatus  = serviceByLoc.get(endpoint.location_id) ?? null;
    const serviceActive  = serviceStatus === "active";
    return {
      locationId:          endpoint.location_id,
      locationName:        loc?.name ?? endpoint.location_id,
      organizationName:    orgNames.get(endpoint.organization_id) ?? endpoint.organization_id,
      endpointStatus:      endpoint.status as string,
      endpointChannel:     endpoint.channel as string,
      providerKey:         endpoint.provider_key,
      totalConversations:  totalConvByLoc.get(endpoint.location_id)  ?? 0,
      recentConversations: recentConvByLoc.get(endpoint.location_id) ?? 0,
      deadLetterCount:     deadLetterByLoc.get(endpoint.location_id) ?? 0,
      serviceStatus,
      pilotReady: endpointActive && serviceActive
    };
  });
}

export type AdminCommunicationLocation = Awaited<ReturnType<typeof getAdminCommunicationLocations>>[number];
