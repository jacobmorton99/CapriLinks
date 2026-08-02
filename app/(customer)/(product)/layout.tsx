import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AccessBlocked } from "@/components/access-blocked";
import {
  getCustomerAccess,
  isBlocked,
  isCustomerLocationLive
} from "@/lib/access/customer-gate";
import { getCurrentWorkspace } from "@/lib/workspace";

function formatDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date(value));
}

export default async function ProductLayout({ children }: { children: React.ReactNode }) {
  const { current } = await getCurrentWorkspace();
  const [access, activationLive] = await Promise.all([
    getCustomerAccess(current.organizationId, current.locationId),
    isCustomerLocationLive(current.organizationId, current.locationId)
  ]);

  // No subscription or payment not yet received → show plan selector
  if (access.level === "no_subscription" || access.level === "pending_payment") {
    redirect("/billing");
  }

  // Payment confirmed but activation not yet approved → show activation status
  if (access.level === "pending_activation") {
    redirect("/activation");
  }

  // Suspended, cancelled, or expired → render block page (do not redirect —
  // the block page has the action buttons the customer needs)
  if (isBlocked(access)) {
    return <AccessBlocked level={access.level} />;
  }

  if (!activationLive) {
    redirect("/activation");
  }

  // active or past_due — allow through. Show banner when past due.
  return (
    <>
      {access.level === "past_due" && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 lg:pl-80">
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <p className="text-sm text-amber-800">
              <strong>Payment past due.</strong>{" "}
              {access.gracePeriodEndsAt
                ? `Service continues through ${formatDate(access.gracePeriodEndsAt)}. `
                : "Service continues during the grace period. "}
              <Link href="/billing" className="font-medium underline underline-offset-2 hover:text-amber-900">
                View billing
              </Link>
            </p>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
