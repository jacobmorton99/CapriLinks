import "server-only";

import { getSmsOutboundMode, parseSmsTestAllowlist } from "@/lib/communications/outbound-policy.mjs";
import { createAdminClient } from "@/lib/supabase/admin";

type ProviderCredentialStatus = {
  key: string;
  label: string;
  accountConfigured: boolean;
  secretConfigured: boolean;
  webhookBaseUrlConfigured: boolean;
};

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

// Each provider owns its own credential-format validation (Twilio's Account SID
// shape, Telnyx's API key prefix, etc). Nothing outside this map may assume a
// specific provider's field names or format.
const PROVIDER_CREDENTIAL_CHECKS: Record<string, () => ProviderCredentialStatus> = {
  twilio: () => {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    return {
      key: "twilio",
      label: "Twilio",
      accountConfigured: Boolean(accountSid && /^AC[a-fA-F0-9]{32}$/.test(accountSid)),
      secretConfigured: Boolean(authToken && authToken.length >= 24),
      webhookBaseUrlConfigured: isPublicHttpsUrl(process.env.TWILIO_WEBHOOK_BASE_URL)
    };
  },
  telnyx: () => {
    const messagingProfileId = process.env.TELNYX_MESSAGING_PROFILE_ID;
    const apiKey = process.env.TELNYX_API_KEY;
    const publicKey = process.env.TELNYX_PUBLIC_KEY;
    return {
      key: "telnyx",
      label: "Telnyx",
      accountConfigured: Boolean(messagingProfileId && messagingProfileId.trim().length > 0),
      secretConfigured: Boolean(apiKey && apiKey.length >= 20 && publicKey && publicKey.length >= 20),
      webhookBaseUrlConfigured: isPublicHttpsUrl(process.env.TELNYX_WEBHOOK_BASE_URL)
    };
  }
};

export async function getHostedSmsReadiness() {
  const workerSecret = process.env.COMMUNICATION_WORKER_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const outboundMode = getSmsOutboundMode();
  const testAllowlist = parseSmsTestAllowlist();

  const providers = Object.values(PROVIDER_CREDENTIAL_CHECKS).map((check) => check());
  const credentialedProviderKeys = new Set(
    providers
      .filter((provider) => provider.accountConfigured && provider.secretConfigured && provider.webhookBaseUrlConfigured)
      .map((provider) => provider.key)
  );

  const configuration = {
    hostedSupabase: isHostedSupabaseUrl(supabaseUrl),
    serviceRoleConfigured: Boolean(serviceRoleKey),
    workerSecretConfigured: Boolean(workerSecret && workerSecret.length >= 32),
    outboundMode,
    testAllowlistConfigured: testAllowlist.length > 0,
    providers
  };

  let database = {
    reachable: false,
    matchingActiveEndpointCount: 0,
    activeEntitledLocationCount: 0,
    outboundEligibleEndpointCount: 0
  };

  if (configuration.hostedSupabase && configuration.serviceRoleConfigured && credentialedProviderKeys.size > 0) {
    const admin = createAdminClient();
    const { data: endpoints, error: endpointError } = await admin
      .from("communication_endpoints")
      .select("location_id,provider_key,capabilities")
      .eq("channel", "sms")
      .eq("status", "active");
    if (endpointError) throw endpointError;

    const credentialedEndpoints = (endpoints ?? []).filter((endpoint) => credentialedProviderKeys.has(endpoint.provider_key));

    const locationIds = [...new Set(credentialedEndpoints.map((endpoint) => endpoint.location_id))];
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

    const outboundEligibleEndpointCount = credentialedEndpoints.filter((endpoint) => {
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
      matchingActiveEndpointCount: credentialedEndpoints.length,
      activeEntitledLocationCount,
      outboundEligibleEndpointCount
    };
  }

  const inboundReady = configuration.hostedSupabase
    && configuration.serviceRoleConfigured
    && credentialedProviderKeys.size > 0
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
