// Pure AI Front Desk readiness classifier. Plain .mjs (no Next/Supabase
// imports) so it is directly unit-testable, mirroring
// lib/communications/readiness-policy.mjs.
//
// States, in increasing order of readiness:
//   not_ready                 — not entitled, or no activated_services record
//                                (or paused/cancelled)
//   ready_for_internal_test   — entitled + service provisioned (status "setup")
//                                but the Business AI Profile has no approved
//                                revision yet — there is no knowledge source
//                                of truth to answer from
//   ready_for_activation_review — entitled + service provisioned ("setup") +
//                                profile approved — knowledge is ready; an
//                                admin can now run Phase 5.9's activation checklist
//   active                     — activated_services.status = "active"
export function classifyAiFrontDeskReadiness({ entitled, activatedServiceStatus, profileApproved }) {
  if (!entitled) return "not_ready";
  if (activatedServiceStatus === "active") return "active";
  if (activatedServiceStatus !== "setup") return "not_ready";
  return profileApproved ? "ready_for_activation_review" : "ready_for_internal_test";
}
