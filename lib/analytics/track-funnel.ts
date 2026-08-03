/**
 * Minimal first-party conversion tracking for the public website → package flow.
 * No third-party analytics provider is wired in (see docs/architecture/current/
 * platform-consolidation-doctrine.md change-control rule — adding a major
 * provider needs founder approval). Events are best-effort: a failed or blocked
 * request must never affect navigation or the user experience.
 */
export type FunnelEventName =
  | "packages_viewed"
  | "worker_expanded"
  | "package_selected"
  | "signup_started";

export type FunnelEventDetail = {
  planSlug?: string;
  workerRoleId?: string;
};

const SESSION_KEY = "capriLinks:analyticsSessionId";

function getSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return "unknown";
  }
}

export function trackFunnelEvent(eventName: FunnelEventName, detail: FunnelEventDetail = {}) {
  if (typeof window === "undefined") return;

  const payload = {
    eventName,
    sessionId: getSessionId(),
    path: window.location.pathname,
    ...detail
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/funnel", blob);
      return;
    }
    void fetch("/api/analytics/funnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true
    }).catch(() => undefined);
  } catch {
    // Never let analytics failures affect the funnel itself.
  }
}
