import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { getPortalQueryContext } from "@/lib/portal/context";
import { createPortalPage, decodePortalCursor, keysetFilter, normalizePageSize } from "@/lib/portal/pagination";

type LeadStage = Database["public"]["Enums"]["lead_stage"];

export const LEAD_STAGES: LeadStage[] = ["new", "qualified", "pending", "scheduled", "won", "lost"];

export async function getLeadsData(input: {
  cursor?: string;
  pageSize?: string;
  search?: string;
  stage?: string;
}) {
  const { supabase, workspace } = await getPortalQueryContext();
  const pageSize = normalizePageSize(input.pageSize);
  const cursor = decodePortalCursor(input.cursor);
  const search = input.search?.trim().slice(0, 100) ?? "";
  const stageFilter = LEAD_STAGES.includes(input.stage as LeadStage) ? (input.stage as LeadStage) : null;

  let query = supabase
    .from("leads")
    .select("id,name,source,stage,estimated_value,next_step,assigned_to,created_at,updated_at")
    .eq("location_id", workspace.locationId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);
  if (cursor) query = query.or(keysetFilter("updated_at", cursor));
  if (search) query = query.ilike("name", `%${search.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`);
  if (stageFilter) query = query.eq("stage", stageFilter);

  const [rowsResult, ...countResults] = await Promise.all([
    query,
    ...LEAD_STAGES.map((stage) =>
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("location_id", workspace.locationId)
        .eq("stage", stage)
    )
  ]);
  if (rowsResult.error) throw rowsResult.error;
  for (const result of countResults) if (result.error) throw result.error;

  const stageCounts = Object.fromEntries(
    LEAD_STAGES.map((stage, index) => [stage, countResults[index].count ?? 0])
  ) as Record<LeadStage, number>;

  return {
    workspace,
    search,
    stageFilter,
    stageCounts,
    page: createPortalPage(rowsResult.data ?? [], pageSize, (lead) => lead.updated_at)
  };
}

export async function getLeadDetail(leadId: string) {
  const { supabase, workspace } = await getPortalQueryContext();

  const [leadResult, membersResult, auditResult] = await Promise.all([
    supabase
      .from("leads")
      .select("id,name,source,stage,estimated_value,next_step,assigned_to,conversation_id,business_ai_profile_id,created_at,updated_at")
      .eq("id", leadId)
      .eq("location_id", workspace.locationId)
      .maybeSingle(),
    supabase.rpc("list_assignable_communication_members", {
      target_location_id: workspace.locationId
    }),
    supabase
      .from("audit_logs")
      .select("id,action,actor_user_id,metadata,created_at")
      .eq("entity_type", "lead")
      .eq("entity_id", leadId)
      .eq("location_id", workspace.locationId)
      .order("created_at", { ascending: false })
      .limit(20)
  ]);

  if (leadResult.error) throw leadResult.error;

  return {
    workspace,
    lead: leadResult.data,
    assignableMembers: membersResult.data ?? [],
    auditLogs: auditResult.data ?? []
  };
}
