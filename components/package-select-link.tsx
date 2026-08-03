"use client";

import Link from "next/link";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";

import { trackFunnelEvent } from "@/lib/analytics/track-funnel";
import { saveSelectedPlan } from "@/lib/package-selection/storage";
import type { PlanSlug } from "@/lib/site-data";

type PackageSelectLinkProps = ComponentPropsWithoutRef<typeof Link> & {
  planSlug: PlanSlug;
};

/**
 * Wraps next/link for package-selection CTAs: persists the choice so it
 * survives a dropped query string later in the handoff, and records the
 * "package_selected" funnel event. Navigation itself is untouched — this
 * only adds a side effect on click.
 */
export const PackageSelectLink = forwardRef<HTMLAnchorElement, PackageSelectLinkProps>(
  ({ planSlug, onClick, ...props }, ref) => {
    return (
      <Link
        ref={ref}
        {...props}
        onClick={(event) => {
          saveSelectedPlan(planSlug);
          trackFunnelEvent("package_selected", { planSlug });
          onClick?.(event);
        }}
      />
    );
  }
);
PackageSelectLink.displayName = "PackageSelectLink";
