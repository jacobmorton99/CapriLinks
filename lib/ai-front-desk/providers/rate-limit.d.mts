export type RateLimitResult = { allowed: boolean; retryAfterMs: number };

export function checkRateLimit(
  organizationId: string,
  options?: { maxCalls?: number; windowMs?: number; now?: number }
): RateLimitResult;

export function resetRateLimitState(): void;
