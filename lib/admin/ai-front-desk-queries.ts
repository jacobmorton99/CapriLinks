import "server-only";

import { checkEntitlement } from "@/lib/billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { classifyAiFrontDeskReadiness } from "@/lib/ai-front-desk/readiness-policy.mjs";
import { computeDisplayHealth, summarizeKnowledgeReadiness } from "@/lib/ai-front-desk/knowledge-policy.mjs";

// Cross-tenant AI Front Desk readiness, for admin/operations/support. Uses the
// service-role client (see lib/admin/queries.ts) since the page is already
// gated by ai_front_desk_manage and several allowed roles (support) are not
// covered by can_access_location()-scoped RLS.
export async function getAiFrontDeskReadinessOverview() {
  const supabase = createAdminClient();

  const [locationsResult, orgsResult, servicesResult, profilesResult, knowledgeResult] = await Promise.all([
    supabase.from("locations").select("id,name,organization_id").eq("is_active", true),
    supabase.from("organizations").select("id,name"),
    supabase.from("activated_services").select("location_id,organization_id,status").eq("service_type", "ai_front_desk"),
    supabase.from("business_ai_profiles").select("location_id,approved_revision_id,business_name"),
    supabase
      .from("ai_knowledge_sources")
      .select("location_id,source_type,profile_revision_id,metadata")
      .eq("status", "active")
      .eq("origin", "business_ai_profile")
  ]);
  for (const result of [locationsResult, orgsResult, servicesResult, profilesResult, knowledgeResult]) {
    if (result.error) throw result.error;
  }

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const serviceByLocation = new Map((servicesResult.data ?? []).map((s) => [s.location_id, s]));
  const profileByLocation = new Map((profilesResult.data ?? []).map((p) => [p.location_id, p]));
  const knowledgeByLocation = new Map<string, NonNullable<typeof knowledgeResult.data>[number][]>();
  for (const row of knowledgeResult.data ?? []) {
    const list = knowledgeByLocation.get(row.location_id) ?? [];
    list.push(row);
    knowledgeByLocation.set(row.location_id, list);
  }

  const rows = await Promise.all(
    (locationsResult.data ?? []).map(async (location) => {
      const entitlement = await checkEntitlement(location.organization_id, "ai_front_desk", location.id);
      const service = serviceByLocation.get(location.id) ?? null;
      const profile = profileByLocation.get(location.id) ?? null;
      const profileApproved = Boolean(profile?.approved_revision_id);
      const readiness = classifyAiFrontDeskReadiness({
        entitled: entitlement.granted,
        activatedServiceStatus: service?.status ?? null,
        profileApproved
      });

      const knowledgeRows = (knowledgeByLocation.get(location.id) ?? []).map((row) => {
        const metadata = (row.metadata ?? {}) as { item_count?: number };
        return {
          health: computeDisplayHealth({
            sourceType: row.source_type,
            itemCount: metadata.item_count ?? 0,
            profileRevisionId: row.profile_revision_id,
            approvedRevisionId: profile?.approved_revision_id ?? null
          })
        };
      });
      const knowledgeSummary = summarizeKnowledgeReadiness(knowledgeRows);

      return {
        locationId: location.id,
        locationName: location.name,
        organizationId: location.organization_id,
        organizationName: orgNames.get(location.organization_id) ?? location.organization_id,
        entitled: entitlement.granted,
        serviceStatus: service?.status ?? null,
        profileBusinessName: profile?.business_name ?? null,
        profileApproved,
        readiness,
        knowledgeSummary
      };
    })
  );

  // Only locations relevant to AI Front Desk (entitled now, or had a service
  // provisioned at some point) — not every location on the platform.
  return rows
    .filter((row) => row.entitled || row.serviceStatus)
    .sort((a, b) => `${a.organizationName}-${a.locationName}`.localeCompare(`${b.organizationName}-${b.locationName}`));
}

export type AiFrontDeskReadinessLocation = Awaited<ReturnType<typeof getAiFrontDeskReadinessOverview>>[number];
