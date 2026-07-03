import "server-only";

// Builds an absolute URL for links embedded in transactional emails.
// Falls back to a relative path when NEXT_PUBLIC_APP_URL is not configured —
// missing env vars must never crash email dispatch.
export function buildAppUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  return `${base}${path}`;
}
