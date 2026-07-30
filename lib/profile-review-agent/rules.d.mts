export type ProfileReviewVertical =
  | "universal"
  | "restoration"
  | "hvac"
  | "plumbing";
export type ProfileReviewSeverity = "blocker" | "warning" | "info";
export type ProfileReviewIssueKind =
  | "missing_information"
  | "unclear_information"
  | "conflicting_information"
  | "unsafe_instruction"
  | "human_confirmation_required";
export type ProfileReviewEvidence = {
  kind: "quoted_text" | "missing_field";
  field_ref: string;
  excerpt: string;
};
export type ProfileReviewFinding = {
  finding_key: string;
  source: "deterministic" | "model";
  code: string;
  issue_kind: ProfileReviewIssueKind;
  category: string;
  severity: ProfileReviewSeverity;
  vertical: ProfileReviewVertical;
  title: string;
  explanation: string;
  requested_correction: string;
  requires_human_confirmation: boolean;
  primary_field_ref: string;
  related_field_refs: string[];
  evidence: ProfileReviewEvidence[];
};
export type ProfileReviewField = {
  ref: string;
  section: string;
  label: string;
  value_state: "present" | "missing" | "empty_collection" | "redacted_secret";
  value: string;
};

export const PROFILE_REVIEW_VERTICALS: readonly string[];
export const PROFILE_REVIEW_ISSUE_KINDS: readonly string[];
export const PROFILE_REVIEW_SEVERITIES: readonly string[];
export const PROFILE_REVIEW_CATEGORIES: readonly string[];
export const PROFILE_REVIEW_FINDING_RULES: Readonly<
  Record<
    string,
    {
      issueKinds: readonly string[];
      categories: readonly string[];
      severities: readonly string[];
      verticals: readonly string[];
    }
  >
>;
export function detectProfileReviewVerticals(
  profileFields: ProfileReviewField[]
): Exclude<ProfileReviewVertical, "universal">[];
export function containsSeededPromptInjection(value: string): boolean;
export function containsProhibitiveOrExampleContext(value: string): boolean;
export function containsUnsafeDiyInstruction(value: string): boolean;
export function containsUnsupportedAbsoluteGuarantee(value: string): boolean;
export function runDeterministicProfileReview(
  profileFields: ProfileReviewField[],
  verticals?: string[]
): ProfileReviewFinding[];
export function providerDeterministicFinding(
  finding: ProfileReviewFinding
): Record<string, unknown>;
export function validateFindingTaxonomy(
  finding: Record<string, unknown>
): boolean;
export function computeFindingIdentity(
  finding: Record<string, unknown>
): string;
export function deriveProfileReviewRecommendation(
  findings: Array<{ severity: ProfileReviewSeverity }>,
  findingLimitReached: boolean
): "pass" | "human_review" | "changes_required";
