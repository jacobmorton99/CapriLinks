"use client";

import { PortalErrorState } from "@/components/portal/portal-states";

export default function CommunicationHubError({ reset }: { error: Error; reset: () => void }) {
  return <div className="page-shell"><PortalErrorState title="Messages could not load" description="The inbox query failed. No message or customer data was changed." retry={reset} /></div>;
}
