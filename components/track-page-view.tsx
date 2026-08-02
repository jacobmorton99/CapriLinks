"use client";

import { useEffect } from "react";

import { trackFunnelEvent, type FunnelEventName } from "@/lib/analytics/track-funnel";

/** Fires one funnel event on mount. Renders nothing. */
export function TrackPageView({ eventName, planSlug }: { eventName: FunnelEventName; planSlug?: string }) {
  useEffect(() => {
    trackFunnelEvent(eventName, { planSlug });
    // Intentionally fire-once on mount, not on every prop change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
