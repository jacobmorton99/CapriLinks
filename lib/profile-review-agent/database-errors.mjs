import { ProfileReviewRuntimeError } from "./contract.mjs";

const PHASE_2_RPC_ERROR_TRANSLATIONS = new Map([
  [
    "Profile Review Agent persistence shadow gate is disabled",
    Object.freeze({
      classification: "ambiguous_provider_outcome",
      safeSummary:
        "Profile Review Agent database shadow gate closed before result persistence",
      code: "database_persistence_gate_disabled",
      leaveForLeaseRecovery: false
    })
  ],
  [
    "Profile Review Agent persistence configuration changed",
    Object.freeze({
      classification: "ambiguous_provider_outcome",
      safeSummary:
        "Profile Review Agent database configuration changed before result persistence",
      code: "database_persistence_configuration_changed",
      leaveForLeaseRecovery: false
    })
  ],
  [
    "Profile Review Agent provider dispatch fence is unavailable",
    Object.freeze({
      classification: "ambiguous_provider_outcome",
      safeSummary:
        "Profile Review Agent provider dispatch fence is unavailable",
      code: "database_provider_dispatch_fence_unavailable",
      leaveForLeaseRecovery: true
    })
  ],
  [
    "Profile Review Agent shadow gate is disabled",
    Object.freeze({
      classification: "gate_disabled",
      safeSummary: "Profile Review Agent database shadow gate is disabled",
      code: "database_shadow_gate_disabled",
      leaveForLeaseRecovery: false
    })
  ],
  [
    "Profile Review Agent configuration changed",
    Object.freeze({
      classification: "configuration_missing",
      safeSummary:
        "Profile Review Agent database configuration no longer matches the claimed run",
      code: "database_configuration_changed",
      leaveForLeaseRecovery: false
    })
  ],
  [
    "Profile Review Agent input snapshot changed",
    Object.freeze({
      classification: "snapshot_changed",
      safeSummary: "Profile Review Agent source snapshot changed",
      code: "database_snapshot_changed",
      leaveForLeaseRecovery: false
    })
  ],
  [
    "Profile Review Agent lease unavailable",
    Object.freeze({
      classification: "lease_expired",
      safeSummary: "Profile Review Agent lease is unavailable",
      code: "database_lease_unavailable",
      leaveForLeaseRecovery: true
    })
  ],
  [
    "Profile Review Agent tenant integrity check failed",
    Object.freeze({
      classification: "tenant_integrity_failed",
      safeSummary: "Profile Review Agent tenant integrity validation failed",
      code: "database_tenant_integrity_failed",
      leaveForLeaseRecovery: false
    })
  ]
]);

export function translateKnownProfileReviewRpcError(error) {
  if (
    !error ||
    typeof error !== "object" ||
    typeof error.message !== "string"
  ) {
    return null;
  }
  const translation = PHASE_2_RPC_ERROR_TRANSLATIONS.get(
    error.message
  );
  if (!translation) return null;

  return new ProfileReviewRuntimeError(
    translation.classification,
    translation.safeSummary,
    {
      safeDetail: {
        stage: "database_rpc",
        code: translation.code,
        retryable: false
      },
      leaveForLeaseRecovery: translation.leaveForLeaseRecovery
    }
  );
}
