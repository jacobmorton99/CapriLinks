import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSmsOutboundMode } from "@/lib/communications/outbound-policy.mjs";
import { classifyEndpointMode, classifyLocationReadiness } from "@/lib/communications/readiness-policy.mjs";

// Communication Hub pilot readiness, per location. Driven by activated_services
// (not by communication_endpoints) so locations that are entitled but have not been
// provisioned yet still show up — getAdminCommunicationLocations only lists locations
// that already have an endpoint, which hides exactly the locations that need setup.
export async function getCommunicationReadinessOverview() {
  const supabase = createAdminClient();
  const outboundMode = getSmsOutboundMode();

  const [servicesResult, subscriptionsResult, locationsResult, orgsResult, endpointsResult] = await Promise.all([
    supabase
      .from("activated_services")
      .select("id,organization_id,location_id,status,subscription_id")
      .eq("service_type", "communication_hub"),
    supabase.from("subscriptions").select("id,status"),
    supabase.from("locations").select("id,name,organization_id"),
    supabase.from("organizations").select("id,name"),
    supabase
      .from("communication_endpoints")
      .select("id,location_id,status,channel,provider_key,provider_account_reference,normalized_address,capabilities")
      .eq("channel", "sms")
  ]);
  for (const result of [servicesResult, subscriptionsResult, locationsResult, orgsResult, endpointsResult]) {
    if (result.error) throw result.error;
  }

  const subscriptionStatusById = new Map((subscriptionsResult.data ?? []).map((s) => [s.id, s.status]));
  const locationById = new Map((locationsResult.data ?? []).map((l) => [l.id, l]));
  const orgNameById = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const endpointsByLocation = new Map<string, NonNullable<typeof endpointsResult.data>[number][]>();
  for (const endpoint of endpointsResult.data ?? []) {
    const list = endpointsByLocation.get(endpoint.location_id) ?? [];
    list.push(endpoint);
    endpointsByLocation.set(endpoint.location_id, list);
  }

  return (servicesResult.data ?? []).map((service) => {
    const location = locationById.get(service.location_id);
    const subscriptionStatus = service.subscription_id ? subscriptionStatusById.get(service.subscription_id) ?? null : null;
    const serviceActive = service.status === "active";
    const entitlementActive = serviceActive && (subscriptionStatus === "trialing" || subscriptionStatus === "active");

    // Prefer an active endpoint when one exists; otherwise surface the most recent one
    // (e.g. paused/disabled) so the admin can re-activate instead of provisioning a duplicate.
    const candidates = endpointsByLocation.get(service.location_id) ?? [];
    const endpoint = candidates.find((item) => item.status === "active") ?? candidates[0] ?? null;
    const endpointActive = endpoint?.status === "active";
    const endpointMode = endpoint ? classifyEndpointMode(endpoint.capabilities as Record<string, unknown>, endpoint.provider_key) : null;

    const readiness = classifyLocationReadiness({
      entitlementActive,
      serviceActive,
      endpointActive: Boolean(endpointActive),
      endpointMode: endpointMode ?? "provisioning",
      outboundMode
    });

    return {
      locationId: service.location_id,
      locationName: location?.name ?? service.location_id,
      organizationId: service.organization_id,
      organizationName: orgNameById.get(service.organization_id) ?? service.organization_id,
      serviceStatus: service.status,
      entitlementActive,
      endpoint: endpoint
        ? {
            id: endpoint.id,
            status: endpoint.status,
            providerKey: endpoint.provider_key,
            providerAccountReference: endpoint.provider_account_reference,
            normalizedAddress: endpoint.normalized_address,
            mode: endpointMode
          }
        : null,
      readiness
    };
  }).sort((a, b) => `${a.organizationName}-${a.locationName}`.localeCompare(`${b.organizationName}-${b.locationName}`));
}

export type CommunicationReadinessLocation = Awaited<ReturnType<typeof getCommunicationReadinessOverview>>[number];

// Locations with an active Communication Hub service but no endpoint at all yet —
// the provisioning form's location picker.
export async function getProvisioningCandidates() {
  const overview = await getCommunicationReadinessOverview();
  return overview.filter((item) => item.entitlementActive && !item.endpoint);
}
