import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

// ─── SHARED ───────────────────────────────────────────────────────────────────

// Every caller in this file is an /admin/* server page already gated by
// middleware (getRequiredAdminCapability + has_admin_capability — see
// middleware.ts and lib/auth/admin-permissions.ts). Several of the tables
// queried below are scoped by RLS to is_platform_operator() (platform_admin /
// operations only) or is_org_member() (requires actual org membership) —
// neither covers support, billing_admin, or analyst, even though
// adminCapabilityRoles already grants those roles several of these pages
// (tenant_directory_view, subscription_manage, support_manage,
// reliability_manage, platform_health_view, customer_health_view,
// analytics_view). Querying with the session client meant those roles
// silently saw partial or empty data instead of an error. The service-role
// client here matches the precedent in lib/admin/communication-queries.ts:
// the page-level capability gate is the access boundary, not table RLS.
async function adminClient() {
  return createAdminClient();
}

// ─── ORGANIZATIONS ────────────────────────────────────────────────────────────

export async function getAdminOrganizations() {
  const supabase = await adminClient();
  const [orgsResult, locationsResult, subscriptionsResult] = await Promise.all([
    supabase.from("organizations").select("id,name,website_url,created_at").order("name").limit(200),
    supabase.from("locations").select("id,organization_id,is_active"),
    supabase.from("subscriptions").select("organization_id,plan_code,status").order("created_at", { ascending: false })
  ]);
  if (orgsResult.error) throw orgsResult.error;
  if (locationsResult.error) throw locationsResult.error;
  if (subscriptionsResult.error) throw subscriptionsResult.error;

  const locationsByOrg = new Map<string, number>();
  for (const loc of locationsResult.data ?? []) {
    locationsByOrg.set(loc.organization_id, (locationsByOrg.get(loc.organization_id) ?? 0) + 1);
  }
  const activeSubs = new Map<string, { plan_code: string; status: string }>();
  for (const sub of subscriptionsResult.data ?? []) {
    if (!activeSubs.has(sub.organization_id) || ["active", "trialing"].includes(sub.status)) {
      activeSubs.set(sub.organization_id, { plan_code: sub.plan_code, status: sub.status });
    }
  }

  return (orgsResult.data ?? []).map((org) => ({
    id: org.id,
    name: org.name,
    website_url: org.website_url,
    created_at: org.created_at,
    locationCount: locationsByOrg.get(org.id) ?? 0,
    subscription: activeSubs.get(org.id) ?? null
  }));
}

// ─── LOCATIONS ────────────────────────────────────────────────────────────────

export async function getAdminLocations() {
  const supabase = await adminClient();
  const [locationsResult, orgsResult, activationsResult, profilesResult] = await Promise.all([
    supabase.from("locations").select("id,name,organization_id,is_active,timezone,created_at").order("name").limit(300),
    supabase.from("organizations").select("id,name"),
    supabase.from("managed_activations").select("location_id,status"),
    supabase.from("business_ai_profiles").select("location_id,profile_health,status,profile_strength")
  ]);
  if (locationsResult.error) throw locationsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (activationsResult.error) throw activationsResult.error;
  if (profilesResult.error) throw profilesResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const activationByLoc = new Map((activationsResult.data ?? []).map((a) => [a.location_id, a.status]));
  const profileByLoc = new Map((profilesResult.data ?? []).map((p) => [p.location_id, p]));

  return (locationsResult.data ?? []).map((loc) => ({
    id: loc.id,
    name: loc.name,
    is_active: loc.is_active,
    timezone: loc.timezone,
    created_at: loc.created_at,
    organizationName: orgNames.get(loc.organization_id) ?? loc.organization_id,
    activationStatus: activationByLoc.get(loc.id) ?? null,
    profile: profileByLoc.get(loc.id) ?? null
  }));
}

// ─── USERS ────────────────────────────────────────────────────────────────────

export async function getAdminUsers() {
  const supabase = await adminClient();
  const [membershipsResult, orgsResult, scopesResult] = await Promise.all([
    supabase.from("organization_memberships").select("id,user_id,organization_id,role,status,created_at").order("created_at", { ascending: false }).limit(300),
    supabase.from("organizations").select("id,name"),
    supabase.from("location_memberships").select("user_id,organization_id,location_id")
  ]);
  if (membershipsResult.error) throw membershipsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (scopesResult.error) throw scopesResult.error;

  const userIds = [...new Set((membershipsResult.data ?? []).map((m) => m.user_id))];
  // user_profiles RLS (user_profiles_self_read) allows any platform-staff role to read
  // every row, so this works for the same session client used above.
  const profilesResult = userIds.length
    ? await supabase.from("user_profiles").select("id,full_name,email").in("id", userIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const profileByUser = new Map((profilesResult.data ?? []).map((p) => [p.id, p]));

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const scopeCountByUser = new Map<string, number>();
  for (const scope of scopesResult.data ?? []) {
    const key = `${scope.user_id}:${scope.organization_id}`;
    scopeCountByUser.set(key, (scopeCountByUser.get(key) ?? 0) + 1);
  }

  return (membershipsResult.data ?? []).map((m) => ({
    id: m.id,
    user_id: m.user_id,
    fullName: profileByUser.get(m.user_id)?.full_name ?? null,
    email: profileByUser.get(m.user_id)?.email ?? null,
    organizationName: orgNames.get(m.organization_id) ?? m.organization_id,
    role: m.role,
    status: m.status,
    created_at: m.created_at,
    locationCount: scopeCountByUser.get(`${m.user_id}:${m.organization_id}`) ?? 0
  }));
}

// ─── ACTIVATIONS ──────────────────────────────────────────────────────────────

const REQUIRED_VERIFICATION_SCENARIOS = [
  "no_answer",
  "caller_id",
  "voicemail_conflict",
  "team_notification",
  "lead_creation",
  "rollback"
];
const MUST_PASS_VERIFICATION_SCENARIOS = new Set([
  "no_answer",
  "caller_id",
  "team_notification",
  "lead_creation",
  "rollback"
]);
const ELIGIBLE_SUBSCRIPTION_STATUSES = new Set(["trialing", "active", "past_due"]);

function textPresent(value: string | null | undefined) {
  return Boolean(value?.trim());
}
function hasSnapshot(value: unknown) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length);
}

export async function getAdminActivations(input: { profileRevisionId?: string } = {}) {
  const supabase = await adminClient();
  let activationsQuery = supabase
    .from("managed_activations")
    .select("id,organization_id,location_id,business_ai_profile_id,profile_revision_id,target_subscription_id,status,go_live_at,profile_health_score,confidence_score,notes,updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (input.profileRevisionId) {
    activationsQuery = activationsQuery.eq("profile_revision_id", input.profileRevisionId);
  }
  const activationsResult = await activationsQuery;
  if (activationsResult.error) throw activationsResult.error;
  const activations = activationsResult.data ?? [];
  if (!activations.length) return [];

  const organizationIds = [...new Set(activations.map((item) => item.organization_id))];
  const locationIds = [...new Set(activations.map((item) => item.location_id))];
  const revisionIds = [...new Set(activations.map((item) => item.profile_revision_id))];
  const [
    orgsResult,
    locationsResult,
    subsResult,
    plansResult,
    profilesResult,
    revisionsResult,
    phoneSetupsResult,
    servicesResult,
    customerApprovalStatusesResult
  ] = await Promise.all([
    supabase.from("organizations").select("id,name").in("id", organizationIds),
    supabase.from("locations").select("id,name").in("id", locationIds),
    supabase.from("subscriptions").select("id,organization_id,location_id,scope,status,plan_code,billing_plan_id,entitlements,grace_period_ends_at,updated_at").in("organization_id", organizationIds),
    supabase.from("billing_plans").select("id,plan_code,scope,package"),
    supabase.from("business_ai_profiles").select("location_id,profile_health,profile_strength").in("location_id", locationIds),
    supabase.from("business_ai_profile_revisions").select("id,status,approved_at").in("id", revisionIds),
    supabase.from("phone_routing_setups").select("id,location_id,status,destination_endpoint_id,forwarding_method,instruction_version,instruction_snapshot,rollback_instructions").in("location_id", locationIds),
    supabase.from("activated_services").select("organization_id,location_id,profile_revision_id,subscription_id,service_type,status").in("location_id", locationIds),
    supabase.rpc("list_managed_activation_customer_approval_statuses")
  ]);
  if (orgsResult.error) throw orgsResult.error;
  if (locationsResult.error) throw locationsResult.error;
  if (subsResult.error) throw subsResult.error;
  if (plansResult.error) throw plansResult.error;
  if (profilesResult.error) throw profilesResult.error;
  if (revisionsResult.error) throw revisionsResult.error;
  if (phoneSetupsResult.error) throw phoneSetupsResult.error;
  if (servicesResult.error) throw servicesResult.error;

  const setupIds = (phoneSetupsResult.data ?? []).map((item) => item.id);
  const destinationIds = (phoneSetupsResult.data ?? [])
    .map((item) => item.destination_endpoint_id)
    .filter((id): id is string => Boolean(id));
  const sentinelId = "00000000-0000-0000-0000-000000000000";
  const [endpointsResult, verificationsResult] = await Promise.all([
    supabase
      .from("communication_endpoints")
      .select("id,organization_id,location_id,channel,status,normalized_address,provider_key")
      .in("id", destinationIds.length ? destinationIds : [sentinelId]),
    supabase
      .from("phone_routing_verifications")
      .select("phone_routing_setup_id,scenario,status,evidence,notes,verified_at")
      .in("phone_routing_setup_id", setupIds.length ? setupIds : [sentinelId])
  ]);
  if (endpointsResult.error) throw endpointsResult.error;
  if (verificationsResult.error) throw verificationsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locationsResult.data ?? []).map((l) => [l.id, l.name]));
  const planById = new Map((plansResult.data ?? []).map((plan) => [plan.id, plan]));
  const profileByLocation = new Map<string, { health: string; strength: number | null }>();
  for (const p of profilesResult.data ?? []) {
    profileByLocation.set(p.location_id, {
      health: p.profile_health ?? "",
      strength: p.profile_strength ?? null
    });
  }
  const revisionById = new Map((revisionsResult.data ?? []).map((revision) => [revision.id, revision]));
  const customerApprovalByActivationId = new Map(
    (customerApprovalStatusesResult.data ?? []).map((item) => [
      item.activation_id,
      item.current_customer_approved
    ])
  );
  const setupByLocation = new Map((phoneSetupsResult.data ?? []).map((setup) => [setup.location_id, setup]));
  const endpointById = new Map((endpointsResult.data ?? []).map((endpoint) => [endpoint.id, endpoint]));
  const verificationsBySetup = new Map<string, NonNullable<typeof verificationsResult.data>>();
  for (const verification of verificationsResult.data ?? []) {
    const rows = verificationsBySetup.get(verification.phone_routing_setup_id) ?? [];
    rows.push(verification);
    verificationsBySetup.set(verification.phone_routing_setup_id, rows);
  }

  // Each row needs an exact matched subscription, a validated entitlement shape, a
  // bound service, verified phone routing, and fresh verification evidence before it
  // can go live. The helpers below each resolve one of those checks in isolation;
  // the final map() only composes their results into readyToActivate.
  type ActivationRow = (typeof activations)[number];
  type SubscriptionRow = NonNullable<typeof subsResult.data>[number];
  type PlanRow = NonNullable<typeof plansResult.data>[number];

  function resolveExactTargetSubscription(activation: ActivationRow) {
    const targetSubscription = (subsResult.data ?? []).find(
      (subscription) => subscription.id === activation.target_subscription_id
    );
    const targetPlan = targetSubscription?.billing_plan_id
      ? planById.get(targetSubscription.billing_plan_id) ?? null
      : null;
    const targetScopeMatches = Boolean(
      targetSubscription && (
        (targetSubscription.scope === "location" && targetSubscription.location_id === activation.location_id) ||
        (targetSubscription.scope === "organization" && targetSubscription.location_id === null)
      )
    );
    const legacyOrganizationProPlus = Boolean(
      targetSubscription?.scope === "organization" && targetPlan?.package === "ai_business_operations"
    );
    const subscription = targetSubscription && targetPlan &&
      targetSubscription.organization_id === activation.organization_id &&
      targetPlan.plan_code === targetSubscription.plan_code &&
      targetPlan.scope === targetSubscription.scope &&
      targetScopeMatches && !legacyOrganizationProPlus
      ? targetSubscription
      : null;
    return { subscription, targetPlan };
  }

  function isPaymentReady(subscription: SubscriptionRow | null) {
    const graceActive = Boolean(
      subscription?.status !== "past_due" ||
      (subscription.grace_period_ends_at && new Date(subscription.grace_period_ends_at).getTime() > Date.now())
    );
    return Boolean(subscription && ELIGIBLE_SUBSCRIPTION_STATUSES.has(subscription.status) && graceActive);
  }

  function hasValidRuntimeEntitlement(subscription: SubscriptionRow | null, targetPlan: PlanRow | null) {
    const entitlementRecord = subscription?.entitlements && typeof subscription.entitlements === "object" && !Array.isArray(subscription.entitlements)
      ? subscription.entitlements as Record<string, unknown>
      : {};
    const cumulativeShapeValid = entitlementRecord.ai_front_desk !== true || entitlementRecord.communication_hub === true;
    const operationsShapeValid = entitlementRecord.ai_business_operations !== true ||
      (entitlementRecord.communication_hub === true && entitlementRecord.ai_front_desk === true);
    return Boolean(
      targetPlan?.package && entitlementRecord[targetPlan.package] === true &&
      cumulativeShapeValid && operationsShapeValid
    );
  }

  function isTargetServiceReady(activation: ActivationRow, targetPlan: PlanRow | null, subscription: SubscriptionRow | null) {
    const targetService = (servicesResult.data ?? []).find((service) =>
      service.organization_id === activation.organization_id &&
      service.location_id === activation.location_id &&
      service.service_type === targetPlan?.package
    );
    return Boolean(
      targetService && ["setup", "active"].includes(targetService.status) &&
      targetService.subscription_id === subscription?.id &&
      (targetService.status === "active" || targetService.profile_revision_id === activation.profile_revision_id)
    );
  }

  function resolvePhoneConfiguration(activation: ActivationRow) {
    const setup = setupByLocation.get(activation.location_id) ?? null;
    const endpoint = setup?.destination_endpoint_id ? endpointById.get(setup.destination_endpoint_id) ?? null : null;
    const exactActiveDestination = Boolean(
      endpoint &&
      endpoint.organization_id === activation.organization_id &&
      endpoint.location_id === activation.location_id &&
      endpoint.channel === "phone" &&
      endpoint.status === "active"
    );
    const phoneConfigurationReady = Boolean(
      setup?.status === "verified" &&
      setup.forwarding_method !== "unknown" &&
      setup.destination_endpoint_id &&
      textPresent(setup.instruction_version) &&
      hasSnapshot(setup.instruction_snapshot) &&
      textPresent(setup.rollback_instructions) &&
      exactActiveDestination
    );
    return { setup, endpoint, exactActiveDestination, phoneConfigurationReady };
  }

  function resolveVerificationReadiness(
    activation: ActivationRow,
    setup: ReturnType<typeof resolvePhoneConfiguration>["setup"],
    subscription: SubscriptionRow | null
  ) {
    const verifications = setup ? verificationsBySetup.get(setup.id) ?? [] : [];
    const failedVerification = verifications.some((item) => item.status === "failed");
    const targetRevision = revisionById.get(activation.profile_revision_id);
    const profileRevisionApproved = targetRevision?.status === "approved" && Boolean(targetRevision.approved_at);
    const evidenceFreshAfter = subscription && targetRevision?.approved_at
      ? Math.max(
          new Date(subscription.updated_at).getTime(),
          new Date(targetRevision.approved_at).getTime()
        )
      : Number.POSITIVE_INFINITY;
    const satisfiedScenarios = REQUIRED_VERIFICATION_SCENARIOS.filter((scenario) => verifications.some((item) => {
      if (item.scenario !== scenario) return false;
      if (!item.verified_at || new Date(item.verified_at).getTime() < evidenceFreshAfter) return false;
      if (item.status === "passed") {
        return Boolean(item.evidence && typeof item.evidence === "object" && Object.keys(item.evidence).length);
      }
      return !MUST_PASS_VERIFICATION_SCENARIOS.has(scenario) && item.status === "not_applicable" && textPresent(item.notes);
    }));
    return {
      profileRevisionApproved,
      verificationReady: !failedVerification && satisfiedScenarios.length === REQUIRED_VERIFICATION_SCENARIOS.length,
      verifiedScenarioCount: satisfiedScenarios.length
    };
  }

  return activations.map((a) => {
    const prof = profileByLocation.get(a.location_id);
    const { subscription, targetPlan } = resolveExactTargetSubscription(a);
    const paymentReady = isPaymentReady(subscription);
    const hasRuntimeEntitlement = hasValidRuntimeEntitlement(subscription, targetPlan);
    const targetServiceReady = isTargetServiceReady(a, targetPlan, subscription);
    const { setup, endpoint, exactActiveDestination, phoneConfigurationReady } = resolvePhoneConfiguration(a);
    const { profileRevisionApproved, verificationReady, verifiedScenarioCount } = resolveVerificationReadiness(a, setup, subscription);
    const customerApproved =
      customerApprovalByActivationId.get(a.id) === true;

    const readyToActivate = a.status === "activation_pending" && paymentReady && hasRuntimeEntitlement && targetServiceReady &&
      profileRevisionApproved && phoneConfigurationReady && verificationReady && customerApproved;

    return {
      id: a.id,
      organizationName: orgNames.get(a.organization_id) ?? a.organization_id,
      locationName: locNames.get(a.location_id) ?? a.location_id,
      status: a.status,
      profileId: a.business_ai_profile_id,
      profileRevisionId: a.profile_revision_id,
      go_live_at: a.go_live_at,
      profile_health_score: a.profile_health_score,
      confidence_score: a.confidence_score,
      notes: a.notes,
      updated_at: a.updated_at,
      billingStatus: subscription?.status ?? null,
      planCode: subscription?.plan_code ?? null,
      targetSubscriptionId: subscription?.id ?? null,
      paymentReady,
      targetServiceReady,
      profileApproved: profileRevisionApproved,
      profileHealth: prof?.health ?? null,
      profileStrength: prof?.strength ?? null,
      endpointStatus: exactActiveDestination ? endpoint?.status ?? null : null,
      endpointAddress: endpoint?.normalized_address ?? null,
      phoneRoutingStatus: setup?.status ?? null,
      phoneConfigurationReady,
      verificationReady,
      customerApproved,
      verifiedScenarioCount,
      requiredScenarioCount: REQUIRED_VERIFICATION_SCENARIOS.length,
      readyToActivate
    };
  });
}

export async function getActivationReadinessForAdmin(profileRevisionId: string) {
  const [activation] = await getAdminActivations({ profileRevisionId });
  return activation ?? null;
}

// ─── SUBSCRIPTIONS ────────────────────────────────────────────────────────────

export async function getAdminSubscriptions() {
  const supabase = await adminClient();
  const [subsResult, orgsResult, locationsResult] = await Promise.all([
    supabase.from("subscriptions").select("id,organization_id,location_id,plan_code,status,scope,current_period_end,entitlements,created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("organizations").select("id,name"),
    supabase.from("locations").select("id,name")
  ]);
  if (subsResult.error) throw subsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (locationsResult.error) throw locationsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locationsResult.data ?? []).map((l) => [l.id, l.name]));

  return (subsResult.data ?? []).map((s) => ({
    id: s.id,
    organizationName: orgNames.get(s.organization_id) ?? s.organization_id,
    locationName: s.location_id ? (locNames.get(s.location_id) ?? s.location_id) : null,
    plan_code: s.plan_code,
    status: s.status,
    scope: s.scope,
    current_period_end: s.current_period_end,
    created_at: s.created_at
  }));
}

// ─── SUPPORT TICKETS ──────────────────────────────────────────────────────────

export async function getAdminSupport() {
  const supabase = await adminClient();
  const [ticketsResult, orgsResult, locationsResult] = await Promise.all([
    supabase.from("support_tickets").select("id,subject,description,category,priority,status,organization_id,location_id,created_at,updated_at,resolved_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("organizations").select("id,name"),
    supabase.from("locations").select("id,name")
  ]);
  if (ticketsResult.error) throw ticketsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (locationsResult.error) throw locationsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locationsResult.data ?? []).map((l) => [l.id, l.name]));

  return (ticketsResult.data ?? []).map((t) => ({
    id: t.id,
    subject: t.subject,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    organizationName: t.organization_id ? (orgNames.get(t.organization_id) ?? t.organization_id) : null,
    locationName: t.location_id ? (locNames.get(t.location_id) ?? t.location_id) : null,
    created_at: t.created_at,
    updated_at: t.updated_at,
    resolved_at: t.resolved_at
  }));
}

// ─── RELIABILITY EVENTS ───────────────────────────────────────────────────────

export async function getAdminReliabilityEvents() {
  const supabase = await adminClient();
  const [eventsResult, orgsResult, locationsResult] = await Promise.all([
    supabase.from("reliability_events").select("id,summary,event_type,severity,status,organization_id,location_id,detected_at,resolved_at,updated_at").order("detected_at", { ascending: false }).limit(200),
    supabase.from("organizations").select("id,name"),
    supabase.from("locations").select("id,name")
  ]);
  if (eventsResult.error) throw eventsResult.error;
  if (orgsResult.error) throw orgsResult.error;
  if (locationsResult.error) throw locationsResult.error;

  const orgNames = new Map((orgsResult.data ?? []).map((o) => [o.id, o.name]));
  const locNames = new Map((locationsResult.data ?? []).map((l) => [l.id, l.name]));

  return (eventsResult.data ?? []).map((e) => ({
    id: e.id,
    summary: e.summary,
    event_type: e.event_type,
    severity: e.severity,
    status: e.status,
    organizationName: e.organization_id ? (orgNames.get(e.organization_id) ?? e.organization_id) : null,
    locationName: e.location_id ? (locNames.get(e.location_id) ?? e.location_id) : null,
    detected_at: e.detected_at,
    resolved_at: e.resolved_at,
    updated_at: e.updated_at
  }));
}

// ─── PLATFORM HEALTH ──────────────────────────────────────────────────────────

export async function getAdminPlatformHealth() {
  const supabase = await adminClient();
  const [
    endpointsActiveResult,
    endpointsTotalResult,
    activationsInProgressResult,
    activationsLiveResult,
    reliabilityOpenResult,
    reliabilityHighResult,
    outboxFailedResult,
    recentEventsResult
  ] = await Promise.all([
    supabase.from("communication_endpoints").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("communication_endpoints").select("id", { count: "exact", head: true }),
    supabase.from("managed_activations").select("id", { count: "exact", head: true }).in("status", ["needs_review", "approved", "activation_pending", "activation_running"]),
    supabase.from("managed_activations").select("id", { count: "exact", head: true }).eq("status", "live"),
    supabase.from("reliability_events").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]),
    supabase.from("reliability_events").select("id", { count: "exact", head: true }).in("status", ["open", "investigating"]).in("severity", ["high", "critical"]),
    supabase.from("communication_outbox").select("id", { count: "exact", head: true }).in("status", ["failed", "dead_letter"]),
    supabase.from("reliability_events").select("id,summary,severity,status,detected_at,organization_id").in("status", ["open", "investigating"]).order("detected_at", { ascending: false }).limit(5)
  ]);

  return {
    endpoints: {
      active: endpointsActiveResult.count ?? 0,
      total: endpointsTotalResult.count ?? 0
    },
    activations: {
      inProgress: activationsInProgressResult.count ?? 0,
      live: activationsLiveResult.count ?? 0
    },
    reliability: {
      open: reliabilityOpenResult.count ?? 0,
      highSeverity: reliabilityHighResult.count ?? 0
    },
    outboxFailed: outboxFailedResult.count ?? 0,
    recentOpenEvents: recentEventsResult.data ?? []
  };
}

// ─── CUSTOMER HEALTH ──────────────────────────────────────────────────────────

export async function getAdminCustomerHealth() {
  const supabase = await adminClient();
  const [orgsResult, profilesResult, liveActivationsResult, servicesResult] = await Promise.all([
    supabase.from("organizations").select("id,name,created_at").order("name").limit(200),
    supabase.from("business_ai_profiles").select("organization_id,status,profile_health,profile_strength"),
    supabase.from("managed_activations").select("organization_id").eq("status", "live"),
    supabase.from("activated_services").select("organization_id,service_type,status").eq("status", "active")
  ]);
  if (orgsResult.error) throw orgsResult.error;
  if (profilesResult.error) throw profilesResult.error;
  if (liveActivationsResult.error) throw liveActivationsResult.error;
  if (servicesResult.error) throw servicesResult.error;

  const profilesByOrg = new Map<string, (typeof profilesResult.data)[number][]>();
  for (const p of profilesResult.data ?? []) {
    const list = profilesByOrg.get(p.organization_id) ?? [];
    list.push(p);
    profilesByOrg.set(p.organization_id, list);
  }
  const liveByOrg = new Set((liveActivationsResult.data ?? []).map((a) => a.organization_id));
  const activeServicesByOrg = new Map<string, number>();
  for (const s of servicesResult.data ?? []) {
    activeServicesByOrg.set(s.organization_id, (activeServicesByOrg.get(s.organization_id) ?? 0) + 1);
  }

  return (orgsResult.data ?? []).map((org) => {
    const profiles = profilesByOrg.get(org.id) ?? [];
    const healthyCount = profiles.filter((p) => p.profile_health === "healthy").length;
    const worstHealth = profiles.some((p) => p.profile_health === "action_required")
      ? "action_required"
      : profiles.some((p) => p.profile_health === "needs_review")
      ? "needs_review"
      : profiles.length > 0
      ? "healthy"
      : null;
    return {
      id: org.id,
      name: org.name,
      created_at: org.created_at,
      profileCount: profiles.length,
      healthyProfileCount: healthyCount,
      worstHealth,
      isLive: liveByOrg.has(org.id),
      activeServiceCount: activeServicesByOrg.get(org.id) ?? 0
    };
  });
}

// ─── ANALYTICS ────────────────────────────────────────────────────────────────

export async function getAdminAnalytics() {
  const supabase = await adminClient();
  const [
    orgsResult,
    activeLocsResult,
    conversationsResult,
    leadsResult,
    tasksResult,
    profilesHealthyResult,
    profilesTotalResult,
    liveActivationsResult,
    notificationsResult,
    openTicketsResult
  ] = await Promise.all([
    supabase.from("organizations").select("id", { count: "exact", head: true }),
    supabase.from("locations").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("conversations").select("id", { count: "exact", head: true }),
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase.from("tasks").select("id", { count: "exact", head: true }),
    supabase.from("business_ai_profiles").select("id", { count: "exact", head: true }).eq("profile_health", "healthy"),
    supabase.from("business_ai_profiles").select("id", { count: "exact", head: true }),
    supabase.from("managed_activations").select("id", { count: "exact", head: true }).eq("status", "live"),
    supabase.from("notifications").select("id", { count: "exact", head: true }),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress"])
  ]);

  const profileTotal = profilesTotalResult.count ?? 0;
  const profileHealthy = profilesHealthyResult.count ?? 0;

  return [
    { label: "Organizations", value: String(orgsResult.count ?? 0), detail: "Total registered" },
    { label: "Active locations", value: String(activeLocsResult.count ?? 0), detail: "is_active = true" },
    { label: "Conversations", value: String(conversationsResult.count ?? 0), detail: "All time" },
    { label: "Leads", value: String(leadsResult.count ?? 0), detail: "All time" },
    { label: "Tasks", value: String(tasksResult.count ?? 0), detail: "All time" },
    { label: "Live activations", value: String(liveActivationsResult.count ?? 0), detail: "Status: live" },
    { label: "Profile health", value: profileTotal > 0 ? `${Math.round((profileHealthy / profileTotal) * 100)}%` : "—", detail: "Healthy profiles" },
    { label: "Notifications", value: String(notificationsResult.count ?? 0), detail: "All time" },
    { label: "Open tickets", value: String(openTicketsResult.count ?? 0), detail: "Open or in progress" }
  ];
}

// ─── AUDIT LOGS ───────────────────────────────────────────────────────────────

export async function getAdminAuditLogs(input: { entityType?: string; limit?: number } = {}) {
  const supabase = await adminClient();
  let query = supabase
    .from("audit_logs")
    .select("id,action,entity_type,entity_id,actor_user_id,organization_id,location_id,metadata,created_at")
    .order("created_at", { ascending: false })
    .limit(input.limit ?? 100);
  if (input.entityType) query = query.eq("entity_type", input.entityType);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}
