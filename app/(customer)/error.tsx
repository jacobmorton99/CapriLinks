"use client";

import { PortalErrorState } from "@/components/portal/portal-states";

export default function CustomerError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="page-shell"><PortalErrorState title="We could not load this workspace" description="Your data was not changed. Retry, or switch locations if the problem continues." retry={reset} /></div>;
}
