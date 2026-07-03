const MODES = new Set(["disabled", "test_allowlist", "production"]);
const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

export function getSmsOutboundMode(value = process.env.COMMUNICATION_SMS_OUTBOUND_MODE) {
  return MODES.has(value) ? value : "disabled";
}

export function parseSmsTestAllowlist(value = process.env.COMMUNICATION_SMS_TEST_ALLOWLIST) {
  if (!value) return [];
  return [...new Set(value.split(",").map((entry) => entry.trim()).filter((entry) => E164_PATTERN.test(entry)))];
}

export function evaluateSmsOutboundPolicy({
  mode,
  recipient,
  endpointStatus,
  endpointCapabilities,
  serviceActive,
  entitled,
  testAllowlist
}) {
  if (getSmsOutboundMode(mode) === "disabled") {
    return { allowed: false, reason: "SMS outbound is disabled" };
  }
  if (endpointStatus !== "active") {
    return { allowed: false, reason: "Active SMS endpoint is required" };
  }
  if (!serviceActive || !entitled) {
    return { allowed: false, reason: "Communication Hub entitlement is not active" };
  }

  const capabilities = endpointCapabilities && typeof endpointCapabilities === "object"
    ? endpointCapabilities
    : {};

  if (mode === "test_allowlist") {
    if (capabilities.test_outbound !== true) {
      return { allowed: false, reason: "SMS endpoint is not enabled for test outbound" };
    }
    if (!testAllowlist.includes(recipient)) {
      return { allowed: false, reason: "SMS recipient is not in the test allowlist" };
    }
    return { allowed: true };
  }

  if (capabilities.outbound !== true || capabilities.a2p_10dlc_status !== "approved") {
    return { allowed: false, reason: "SMS production outbound requires A2P approval" };
  }
  return { allowed: true };
}
