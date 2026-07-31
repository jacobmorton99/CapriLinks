import "server-only";

import { isBearerTokenAuthorized } from "@/lib/communications/bearer-auth.mjs";

// Deliberately a dedicated secret, not the shared CRON_SECRET used by the
// communications/email/billing/observability cron routes -- narrower blast
// radius for a worker with full service-role database access, mirroring the
// existing COMMUNICATION_WORKER_SECRET precedent (a specific secret
// alongside the general one for a more sensitive internal worker).
export function isProfileReviewAgentCronAuthorized(request: Request) {
  return isBearerTokenAuthorized(
    request.headers.get("authorization"),
    process.env.PROFILE_REVIEW_AGENT_CRON_SECRET
  );
}
