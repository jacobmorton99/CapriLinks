const CARRIER_WAITING = new Set(["pending", "submitted", "in_review", "processing"]);

function verificationPassed(verifications, scenario) {
  return verifications.some((item) => item.scenario === scenario && item.status === "passed");
}

function phoneStatus(setupStatus, destinationReady) {
  if (setupStatus === "verified" && destinationReady) return { state: "ready", label: "Ready" };
  if (setupStatus === "verified") return { state: "action_required", label: "Destination needs attention" };
  if (setupStatus === "blocked") return { state: "action_required", label: "Needs attention" };
  if (setupStatus === "rolled_back") return { state: "not_ready", label: "Rolled back" };
  if (setupStatus) return { state: "in_progress", label: "Setup in progress" };
  return { state: "not_ready", label: "Not configured" };
}

function outboundSmsStatus(capabilities = null) {
  const a2pStatus = String(capabilities?.a2p_10dlc_status ?? "").toLowerCase();
  if (capabilities?.outbound === true && a2pStatus === "approved") {
    return { state: "ready", label: "Ready" };
  }
  if (CARRIER_WAITING.has(a2pStatus)) {
    return { state: "external_wait", label: "Waiting on carrier" };
  }
  if (["rejected", "suspended", "failed"].includes(a2pStatus)) {
    return { state: "action_required", label: "Carrier action required" };
  }
  return { state: "not_ready", label: "Not configured" };
}

export function getActivationCapabilityStatuses({
  phoneSetupStatus = null,
  phoneDestinationReady = false,
  verifications = [],
  smsCapabilities = null
} = {}) {
  const calls = phoneStatus(phoneSetupStatus, phoneDestinationReady);
  const notificationsReady = verificationPassed(verifications, "team_notification");
  const leadCaptureReady = verificationPassed(verifications, "lead_creation");
  const sms = outboundSmsStatus(smsCapabilities);

  return {
    aiCalls: calls,
    teamNotifications: notificationsReady
      ? { state: "ready", label: "Ready" }
      : { state: "in_progress", label: "Needs verification" },
    leadCapture: leadCaptureReady
      ? { state: "ready", label: "Ready" }
      : { state: "in_progress", label: "Needs verification" },
    outboundSms: sms,
    voiceLaunchBlocked: calls.state !== "ready" || !notificationsReady || !leadCaptureReady,
    smsBlocksVoiceLaunch: false
  };
}
