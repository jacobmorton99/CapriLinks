import "server-only";

import { checkEntitlement } from "@/lib/billing";
import { getPortalQueryContext } from "@/lib/portal/context";
import { getKnowledgeReadiness } from "./knowledge-queries";
import { classifyAiFrontDeskReadiness } from "./readiness-policy.mjs";

// Customer-facing AI Front Desk readiness view, scoped to the current workspace.
// Business AI Profile approval remains the knowledge source of truth — this
// view never reads or writes anything else profile-related; it only checks
// whether an approved revision exists.
export async function getAiFrontDeskView() {
  const { supabase, workspace } = await getPortalQueryContext();

  const [entitlement, serviceResult, profileResult] = await Promise.all([
    checkEntitlement(workspace.organizationId, "ai_front_desk", workspace.locationId),
    supabase
      .from("activated_services")
      .select("id,status,activated_at")
      .eq("location_id", workspace.locationId)
      .eq("service_type", "ai_front_desk")
      .maybeSingle(),
    supabase
      .from("business_ai_profiles")
      .select("id,business_name,approved_revision_id,profile_health,profile_strength")
      .eq("location_id", workspace.locationId)
      .maybeSingle()
  ]);
  if (serviceResult.error) throw serviceResult.error;
  if (profileResult.error) throw profileResult.error;

  const service = serviceResult.data;
  const profile = profileResult.data;
  const profileApproved = Boolean(profile?.approved_revision_id);

  const readiness = classifyAiFrontDeskReadiness({
    entitled: entitlement.granted,
    activatedServiceStatus: service?.status ?? null,
    profileApproved
  });

  // No point reading knowledge sources for a customer who isn't entitled yet.
  const knowledge = entitlement.granted ? await getKnowledgeReadiness() : null;

  return {
    workspace,
    entitled: entitlement.granted,
    service,
    profile,
    profileApproved,
    readiness,
    knowledge
  };
}

export type AiFrontDeskView = Awaited<ReturnType<typeof getAiFrontDeskView>>;
