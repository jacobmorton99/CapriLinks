import type { ProfileReviewFinding, ProfileReviewField } from "./rules.mjs";

export const PROFILE_REVIEW_MAX_INPUT_BYTES: number;
export const PROFILE_REVIEW_MAX_PROFILE_FIELDS: number;
export const PROFILE_REVIEW_MAX_FIELD_CHARACTERS: number;
export const PROFILE_REVIEW_MAX_COLLECTION_ITEMS: number;
export const PROFILE_REVIEW_MAX_NESTING_DEPTH: number;

export type ClaimedProfileReviewSource = {
  profileRevisionId: string;
  businessAiProfileId: string;
  organizationId: string;
  locationId: string;
  revisionVersion: number;
  submittedAt: string;
  normalizedProfile: Record<string, unknown>;
  inputSnapshotSha256: string;
};

export type PreparedProfileReviewInput = {
  normalizedSnapshot: ClaimedProfileReviewSource;
  providerProjection: {
    input_schema_version: string;
    verticals: string[];
    profile_fields: ProfileReviewField[];
    deterministic_findings: Record<string, unknown>[];
  };
  profileFields: ProfileReviewField[];
  fieldMap: Map<string, ProfileReviewField>;
  verticals: string[];
  deterministicFindings: ProfileReviewFinding[];
  secretFieldRefs: readonly string[];
};

export function containsCredentialLikeValue(value: unknown): boolean;
export function prepareProfileReviewInput(
  source: ClaimedProfileReviewSource
): PreparedProfileReviewInput;
