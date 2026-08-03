// Pure per-location pilot readiness classifiers used by the admin Communication
// Hub readiness view. Unlike getHostedSmsReadiness (readiness.ts — global Twilio
// env config), these only look at data already loaded by the caller, so they have
// no DB/env dependency of their own and are plain, directly testable functions
// (mirrors outbound-policy.mjs).

// "manual" — no live provider registered for this key; capability flags
//   guarantee outbound dispatch fails closed (resolveCommunicationProvider has
//   no adapter registered for keys outside LIVE_DISPATCH_PROVIDER_KEYS).
// "test_internal" — test_outbound capability is set; still gated by
//   COMMUNICATION_SMS_OUTBOUND_MODE=test_allowlist and the recipient allowlist.
// "live_ready" — outbound is enabled and A2P 10DLC is approved. Provisioning this
//   phase never creates this state; it only exists to classify a future live endpoint.
// "provisioning" — endpoint exists but no capability flags are set yet.
//
// Keep this in sync with the provider branches registered in
// lib/communications/providers/registry.ts.
//
// Telnyx removed from active launch dispatch 2026-07-27
// (docs/caprilinks-phase0-reconciliation-2026-07.md §4.1) — the adapter is
// preserved as inactive/future-provider infrastructure, not deleted, but is
// no longer classified as a live dispatch path here. Twilio is the sole
// active/rollback SMS provider until HighLevel's messaging capability is
// proof-tested.
const LIVE_DISPATCH_PROVIDER_KEYS = new Set(["twilio"]);

export function classifyEndpointMode(capabilities, providerKey) {
  const caps = capabilities && typeof capabilities === "object" ? capabilities : {};
  if (caps.outbound === true && caps.a2p_10dlc_status === "approved") return "live_ready";
  if (caps.test_outbound === true) return "test_internal";
  if (caps.inbound === true || caps.sms === true || (providerKey && !LIVE_DISPATCH_PROVIDER_KEYS.has(providerKey))) return "manual";
  return "provisioning";
}

export function classifyLocationReadiness({ entitlementActive, serviceActive, endpointActive, endpointMode, outboundMode }) {
  if (!entitlementActive || !serviceActive || !endpointActive) return "not_ready";
  if (endpointMode === "live_ready" && outboundMode === "production") return "ready_for_live_provider";
  return "ready_for_internal_test";
}
