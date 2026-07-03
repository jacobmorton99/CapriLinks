// Validates a user-supplied "next" redirect target for the login/signup flow.
// Only same-origin paths we explicitly support are allowed, preventing the
// query string from being used as an open redirect.
const ALLOWED_NEXT_PATHS = new Set(["/business-ai-profile", "/get-started", "/dashboard", "/onboarding"]);
const INVITATION_NEXT_PATTERN = /^\/invitations\/[0-9a-f]{64}$/;

export function safeAuthNextPath(value: string | undefined | null): string | undefined {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return undefined;
  const path = value.split("?")[0];
  return ALLOWED_NEXT_PATHS.has(path) || INVITATION_NEXT_PATTERN.test(path) ? value : undefined;
}
