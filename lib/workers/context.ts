import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

const REQUIRED_ROUTING_SCENARIOS = [
  "no_answer",
  "caller_id",
  "voicemail_conflict",
  "team_notification",
  "lead_creation",
  "rollback"
] as const;

export async function getStandardCallIntakeContext(
  admin: SupabaseClient<Database>,
  locationId: string
) {
  const { data: location, error: locationError } = await admin
    .from("locations")
    .select("id,organization_id,name")
    .eq("id", locationId)
    .maybeSingle();
  if (locationError) throw locationError;
  if (!location) return null;

  const [organizationResult, packageResult, profileResult, activationResult, serviceResult, routingResult] = await Promise.all([
    admin.from("organizations").select("id,name").eq("id", location.organization_id).single(),
    admin.rpc("resolve_location_package_identity", {
      target_organization_id: location.organization_id,
      target_location_id: location.id
    }),
    admin.from("business_ai_profiles")
      .select("id,business_name,current_revision_id,approved_revision_id,status")
      .eq("location_id", location.id)
      .maybeSingle(),
    admin.from("managed_activations")
      .select("id,status,active_profile_revision_id,target_subscription_id")
      .eq("location_id", location.id)
      .maybeSingle(),
    admin.from("activated_services")
      .select("id,status,service_type,profile_revision_id,subscription_id")
      .eq("location_id", location.id)
      .eq("service_type", "communication_hub")
      .maybeSingle(),
    admin.from("phone_routing_setups")
      .select("id,status,destination_endpoint_id,forwarding_method,instruction_version,instruction_snapshot,rollback_instructions")
      .eq("location_id", location.id)
      .maybeSingle()
  ]);
  for (const result of [organizationResult, packageResult, profileResult, activationResult, serviceResult, routingResult]) {
    if (result.error) throw result.error;
  }

  const packageResolution = packageResult.data?.[0] ?? null;
  const [subscriptionResult, revisionResult, verificationResult, endpointResult] = await Promise.all([
    packageResolution?.subscription_id
      ? admin.from("subscriptions").select("id,plan_code,status,entitlements").eq("id", packageResolution.subscription_id).single()
      : Promise.resolve({ data: null, error: null }),
    activationResult.data?.active_profile_revision_id
      ? admin.from("business_ai_profile_revisions").select("*").eq("id", activationResult.data.active_profile_revision_id).single()
      : Promise.resolve({ data: null, error: null }),
    routingResult.data?.id
      ? admin.from("phone_routing_verifications")
          .select("scenario,status,evidence,notes")
          .eq("phone_routing_setup_id", routingResult.data.id)
      : Promise.resolve({ data: [], error: null }),
    routingResult.data?.destination_endpoint_id
      ? admin.from("communication_endpoints")
          .select("id,status,normalized_address,provider_key,provider_account_reference")
          .eq("id", routingResult.data.destination_endpoint_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null })
  ]);
  for (const result of [subscriptionResult, revisionResult, verificationResult, endpointResult]) {
    if (result.error) throw result.error;
  }

  const verificationByScenario = new Map((verificationResult.data ?? []).map((item) => [item.scenario, item]));
  const verificationComplete = REQUIRED_ROUTING_SCENARIOS.every((scenario) => {
    const item = verificationByScenario.get(scenario);
    if (!item) return false;
    if (item.status === "passed") return Boolean(item.evidence && Object.keys(item.evidence as object).length);
    return scenario === "voicemail_conflict" && item.status === "not_applicable" && Boolean(item.notes?.trim());
  });
  const subscription = subscriptionResult.data;
  const profile = profileResult.data;
  const activation = activationResult.data;
  const service = serviceResult.data;
  const routing = routingResult.data;
  const endpoint = endpointResult.data;
  const isStandardPlan = packageResolution?.plan_code === "communication_hub_monthly"
    || packageResolution?.plan_code === "communication_hub_annual";
  const standardEntitled = Boolean(
    isStandardPlan
    && subscription
    && ["trialing", "active", "past_due"].includes(subscription.status)
    && (subscription.entitlements as Record<string, unknown> | null)?.communication_hub === true
    && service?.status === "active"
    && service.subscription_id === subscription.id
  );
  const profileActive = Boolean(
    profile
    && activation?.status === "live"
    && activation.active_profile_revision_id
    && profile.current_revision_id === activation.active_profile_revision_id
    && service?.profile_revision_id === activation.active_profile_revision_id
    && revisionResult.data
  );
  const routingVerified = Boolean(
    routing?.status === "verified"
    && routing.forwarding_method !== "unknown"
    && routing.instruction_version?.trim()
    && routing.instruction_snapshot
    && Object.keys(routing.instruction_snapshot as object).length
    && routing.rollback_instructions?.trim()
    && endpoint?.status === "active"
    && verificationComplete
  );

  return {
    organizationId: location.organization_id,
    organizationName: organizationResult.data?.name ?? "Organization",
    locationId: location.id,
    locationName: location.name,
    planCode: packageResolution?.plan_code ?? null,
    subscription,
    profile,
    activation,
    service,
    routing,
    endpoint,
    revisionRow: revisionResult.data,
    readiness: {
      tenantResolved: true,
      standardEntitled,
      profileActive,
      routingVerified
    }
  };
}
