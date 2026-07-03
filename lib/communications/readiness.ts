import "server-only";

import { getSmsOutboundMode, parseSmsTestAllowlist } from "@/lib/communications/outbound-policy.mjs";
import { createAdminClient } from "@/lib/supabase/admin";

function isHostedSupabaseUrl(value: string | undefined) {
  if (!value) return false;
  try {
    const host = new URL(value).hostname;
    return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
  } catch {
    return false;
  }
}

function isPublicHttpsUrl(value: string | undefined) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

export async function getHostedSmsReadiness() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const workerSecret = process.env.COMMUNICATION_WORKER_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const webhookBaseUrl = process.env.TWILIO_WEBHOOK_BASE_URL;
  const outboundMode = getSmsOutboundMode();
  const testAllowlist = parseSmsTestAllowlist();

  const configuration = {
    hostedSupabase: isHostedSupabaseUrl(supabaseUrl),
    serviceRoleConfigured: Boolean(serviceRoleKey),
    twilioAccountConfigured: Boolean(accountSid && /^AC[a-fA-F0-9]{32}$/.test(accountSid)),
    twilioAuthTokenConfigured: Boolean(authToken && authToken.length >= 24),
    publicWebhookBaseUrl: isPublicHttpsUrl(webhookBaseUrl),
    workerSecretConfigured: Boolean(workerSecret && workerSecret.length >= 32),
    outboundMode,
    testAllowlistConfigured: testAllowlist.length > 0
  };

  let database = {
    reachable: false,
    matchingActiveEndpointCount: 0,
    activeEntitledLocationCount: 0,
    outboundEligibleEndpointCount: 0
  };

  if (configuration.hostedSupabase && configuration.serviceRoleConfigured && accountSid) {
    const admin = createAdminClient();
    const { data: endpoints, error: endpointError } = await admin
      .from("communication_endpoints")
      .select("location_id,capabilities")
      .eq("provider_key", "twilio")
      .eq("provider_account_reference", accountSid)
      .eq("channel", "sms")
      .eq("status", "active");
    if (endpointError) throw endpointError;

    const locationIds = [...new Set((endpoints ?? []).map((endpoint) => endpoint.location_id))];
    let activeEntitledLocationCount = 0;
    const entitledLocationIds = new Set<string>();
    for (const locationId of locationIds) {
      const { data: entitled, error: entitlementError } = await admin.rpc(
        "has_active_communication_entitlement",
        { target_location_id: locationId }
      );
      if (entitlementError) throw entitlementError;
      if (entitled) {
        activeEntitledLocationCount += 1;
        entitledLocationIds.add(locationId);
      }
    }

    const outboundEligibleEndpointCount = (endpoints ?? []).filter((endpoint) => {
      if (!entitledLocationIds.has(endpoint.location_id)) return false;
      const capabilities = endpoint.capabilities as Record<string, unknown>;
      if (outboundMode === "test_allowlist") return capabilities.test_outbound === true && testAllowlist.length > 0;
      if (outboundMode === "production") {
        return capabilities.outbound === true && capabilities.a2p_10dlc_status === "approved";
      }
      return false;
    }).length;

    database = {
      reachable: true,
      matchingActiveEndpointCount: endpoints?.length ?? 0,
      activeEntitledLocationCount,
      outboundEligibleEndpointCount
    };
  }

  const inboundReady = configuration.hostedSupabase
    && configuration.serviceRoleConfigured
    && configuration.twilioAccountConfigured
    && configuration.twilioAuthTokenConfigured
    && configuration.publicWebhookBaseUrl
    && database.reachable
    && database.matchingActiveEndpointCount > 0
    && database.activeEntitledLocationCount === database.matchingActiveEndpointCount;
  const outboundReady = inboundReady
    && configuration.workerSecretConfigured
    && outboundMode !== "disabled"
    && database.outboundEligibleEndpointCount === database.matchingActiveEndpointCount;
  const ready = outboundReady
    && database.reachable
    && database.matchingActiveEndpointCount > 0;

  return { ready, inboundReady, outboundReady, configuration, database };
}
