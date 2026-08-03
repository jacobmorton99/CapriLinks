import type { ProfileReviewRuntimeError } from "./contract.mjs";

export function translateKnownProfileReviewRpcError(
  error: unknown
): ProfileReviewRuntimeError | null;
