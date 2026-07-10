// Provider-neutral orchestration for the AI profile pre-screen: bounds a
// provider call to a short best-effort timeout and normalizes every outcome
// (success, provider error, timeout, or no provider configured) into the
// same persisted-result shape. Never throws — a caller can always safely
// persist whatever this returns. Pure/no I/O beyond calling the injected
// provider, so this is directly unit-testable without network or a database.

export const DEFAULT_TIMEOUT_MS = 4500;

function timeoutRejection(ms) {
  return new Promise((_resolve, reject) => {
    setTimeout(() => {
      const error = new Error("Profile pre-screen timed out");
      error.code = "timeout";
      reject(error);
    }, ms);
  });
}

// A revision only needs to be screened once — a retried/duplicate submit for
// the same revision must not re-run (and re-bill) the pre-screen.
export function shouldRunPrescreen(existingResult) {
  return existingResult === null || existingResult === undefined;
}

export async function runPrescreen({ provider, request, rulesVersion, timeoutMs = DEFAULT_TIMEOUT_MS, now = () => new Date().toISOString() }) {
  const checkedAt = now();

  if (!provider) {
    return {
      status: "unavailable",
      flags: [],
      checked_at: checkedAt,
      provider: null,
      model: null,
      rules_version: rulesVersion,
      error: { code: "not_configured", message: "No AI provider is configured for the profile pre-screen." }
    };
  }

  try {
    const result = await Promise.race([provider.screenProfile(request), timeoutRejection(timeoutMs)]);
    return {
      status: result.status,
      flags: result.flags,
      checked_at: checkedAt,
      provider: provider.name,
      model: result.model ?? null,
      rules_version: rulesVersion,
      error: null
    };
  } catch (error) {
    return {
      status: "unavailable",
      flags: [],
      checked_at: checkedAt,
      provider: provider.name ?? null,
      model: null,
      rules_version: rulesVersion,
      error: {
        code: error && error.code ? error.code : "provider_error",
        message: error instanceof Error ? error.message : "Profile pre-screen failed"
      }
    };
  }
}
