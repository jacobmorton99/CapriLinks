import type { PreparedProfileReviewInput } from "./input.mjs";
import type { ProfileReviewFinding } from "./rules.mjs";

export type ValidatedProfileReviewOutput = {
  assessmentSummary: string;
  findingLimitReached: boolean;
  rawValidatedOutput: Record<string, unknown>;
  modelFindings: ProfileReviewFinding[];
  combinedFindings: ProfileReviewFinding[];
  recommendation: "pass" | "human_review" | "changes_required";
  normalizedOutputCanonicalJson: string;
};

export function validateProfileReviewModelOutput(
  rawOutput: unknown,
  prepared: PreparedProfileReviewInput
): ValidatedProfileReviewOutput;
