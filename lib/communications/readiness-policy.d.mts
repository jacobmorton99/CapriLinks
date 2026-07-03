export type EndpointMode = "manual" | "test_internal" | "live_ready" | "provisioning";
export type LocationReadiness = "not_ready" | "ready_for_internal_test" | "ready_for_live_provider";

export function classifyEndpointMode(
  capabilities: Record<string, unknown> | null | undefined,
  providerKey?: string | null
): EndpointMode;

export function classifyLocationReadiness(input: {
  entitlementActive: boolean;
  serviceActive: boolean;
  endpointActive: boolean;
  endpointMode: EndpointMode;
  outboundMode: "disabled" | "test_allowlist" | "production";
}): LocationReadiness;
