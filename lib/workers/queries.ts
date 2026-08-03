import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentWorkspace } from "@/lib/workspace";
import { planSlugFromCode } from "@/lib/package-identity";
import { getWorkerDefinitionsForPackage, workerRegistry, CALL_INTAKE_ROLE_ID } from "@/lib/workers/registry";
import { getStandardCallIntakeContext } from "@/lib/workers/context";

export async function getAdminWorkerRegistryView() {
  const admin = createAdminClient();
  const [incidentsResult, runsResult] = await Promise.all([
    admin.from("reliability_events")
      .select("id,role_id,status")
      .not("role_id", "is", null)
      .in("status", ["open", "investigating"]),
    // mode+status here (not just for display) drive provenLive below — a
    // synthetic pass never counts as live proof, only a real provider-backed
    // call that actually passed does.
    admin.from("role_lab_runs")
      .select("id,role_id,status,mode,created_at")
      .order("created_at", { ascending: false })
      .limit(200)
  ]);
  if (incidentsResult.error) throw incidentsResult.error;
  if (runsResult.error) throw runsResult.error;
  return workerRegistry.map((worker) => {
    const runsForWorker = (runsResult.data ?? []).filter((run) => run.role_id === worker.roleId);
    return {
      ...worker,
      openIncidents: (incidentsResult.data ?? []).filter((incident) => incident.role_id === worker.roleId).length,
      latestRun: runsForWorker[0] ?? null,
      // Real-time, not stored: recomputed from actual run history on every load.
      provenLive: runsForWorker.some((run) => run.mode === "provider_backed" && run.status === "passed")
    };
  });
}

export async function getRoleLabView(locationId?: string) {
  const admin = createAdminClient();
  const { data: locations, error: locationsError } = await admin
    .from("locations")
    .select("id,organization_id,name")
    .eq("is_active", true)
    .order("name");
  if (locationsError) throw locationsError;
  const organizationIds = [...new Set((locations ?? []).map((location) => location.organization_id))];
  const { data: organizations, error: organizationsError } = organizationIds.length
    ? await admin.from("organizations").select("id,name").in("id", organizationIds)
    : { data: [], error: null };
  if (organizationsError) throw organizationsError;
  const organizationNames = new Map((organizations ?? []).map((organization) => [organization.id, organization.name]));
  const locationOptions = (locations ?? []).map((location) => ({
    id: location.id,
    organizationId: location.organization_id,
    locationName: location.name,
    organizationName: organizationNames.get(location.organization_id) ?? "Organization"
  }));
  const selectedLocationId = locationId && locationOptions.some((item) => item.id === locationId)
    ? locationId
    : locationOptions[0]?.id;
  const context = selectedLocationId ? await getStandardCallIntakeContext(admin, selectedLocationId) : null;
  let runsQuery = admin.from("role_lab_runs")
    .select("*")
    .eq("role_id", CALL_INTAKE_ROLE_ID)
    .order("created_at", { ascending: false })
    .limit(20);
  if (selectedLocationId) runsQuery = runsQuery.eq("location_id", selectedLocationId);
  const { data: runs, error: runsError } = await runsQuery;
  if (runsError) throw runsError;
  const runIds = (runs ?? []).map((run) => run.id);
  const { data: events, error: eventsError } = runIds.length
    ? await admin.from("role_lab_events").select("*").in("run_id", runIds).order("sequence_number")
    : { data: [], error: null };
  if (eventsError) throw eventsError;
  const { data: callSessions, error: callSessionsError } = runIds.length
    ? await admin.from("call_sessions")
        .select("id,role_lab_run_id,webhook_authenticated,assistant_request_latency_ms,status,provider_key")
        .in("role_lab_run_id", runIds)
    : { data: [], error: null };
  if (callSessionsError) throw callSessionsError;
  return {
    locations: locationOptions,
    selectedLocationId: selectedLocationId ?? null,
    context,
    runs: (runs ?? []).map((run) => ({
      ...run,
      events: (events ?? []).filter((event) => event.run_id === run.id),
      callSession: (callSessions ?? []).find((session) => session.role_lab_run_id === run.id) ?? null
    }))
  };
}

export async function getCustomerWorkersView() {
  const workspace = await getCurrentWorkspace();
  const packageId = planSlugFromCode(workspace.current.planCode);
  const workers = packageId ? getWorkerDefinitionsForPackage(packageId) : [];
  const admin = createAdminClient();
  const context = packageId === "standard"
    ? await getStandardCallIntakeContext(admin, workspace.current.locationId)
    : null;
  const { data: runs, error: runsError } = await admin.from("role_lab_runs")
    .select("id,status,mode,scenario,created_at,completed_at,failure_summary,actual_result")
    .eq("organization_id", workspace.current.organizationId)
    .eq("location_id", workspace.current.locationId)
    .eq("role_id", CALL_INTAKE_ROLE_ID)
    .eq("mode", "provider_backed")
    .order("created_at", { ascending: false })
    .limit(5);
  if (runsError) throw runsError;
  const { data: intakes, error: intakesError } = await admin.from("call_intake_records")
    .select("id,status,conversation_id,summary,callback_number,reason_for_call,service_requested,urgency,created_at")
    .eq("organization_id", workspace.current.organizationId)
    .eq("location_id", workspace.current.locationId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (intakesError) throw intakesError;
  return { workspace, packageId, workers, context, runs: runs ?? [], intakes: intakes ?? [] };
}
