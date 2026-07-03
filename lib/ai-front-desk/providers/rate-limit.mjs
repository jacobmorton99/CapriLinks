// Lightweight, in-memory, per-organization rate limiter for live AI provider
// calls. This is a single-instance, best-effort guardrail — not a
// distributed limiter — which matches the "lightweight" scope of this phase.
// It exists to stop a runaway loop (e.g. a bug in the test harness, or rapid
// repeated manual testing) from generating unbounded provider cost, not to
// enforce a hard customer-facing quota.

const DEFAULT_MAX_CALLS = 20;
const DEFAULT_WINDOW_MS = 60_000;

const _callLog = new Map();

export function checkRateLimit(organizationId, options = {}) {
  const maxCalls = options.maxCalls ?? DEFAULT_MAX_CALLS;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = options.now ?? Date.now();

  const timestamps = (_callLog.get(organizationId) ?? []).filter((timestamp) => now - timestamp < windowMs);
  if (timestamps.length >= maxCalls) {
    const retryAfterMs = windowMs - (now - timestamps[0]);
    _callLog.set(organizationId, timestamps);
    return { allowed: false, retryAfterMs };
  }

  timestamps.push(now);
  _callLog.set(organizationId, timestamps);
  return { allowed: true, retryAfterMs: 0 };
}

// Test-only escape hatch — production code never needs to clear state.
export function resetRateLimitState() {
  _callLog.clear();
}
