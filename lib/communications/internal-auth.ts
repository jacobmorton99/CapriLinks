import "server-only";

import { isBearerTokenAuthorized } from "@/lib/communications/bearer-auth.mjs";

export function isCommunicationWorkerAuthorized(request: Request) {
  return isBearerTokenAuthorized(
    request.headers.get("authorization"),
    process.env.COMMUNICATION_WORKER_SECRET
  );
}

export function isCommunicationCronAuthorized(request: Request) {
  return isBearerTokenAuthorized(
    request.headers.get("authorization"),
    process.env.CRON_SECRET
  );
}
