export type AiFrontDeskReadiness =
  | "not_ready"
  | "ready_for_internal_test"
  | "ready_for_activation_review"
  | "active";

export function classifyAiFrontDeskReadiness(input: {
  entitled: boolean;
  activatedServiceStatus: "setup" | "active" | "paused" | "cancelled" | null;
  profileApproved: boolean;
}): AiFrontDeskReadiness;
