import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { ActivatedServiceType, EntitlementResult } from "./types";

// Three-part runtime entitlement gate (wraps the check_entitlement RPC):
//   1. Active subscription for the package (status active or past_due)
//   2. Entitlements jsonb grants the package key
//   3. activated_services record exists and is active
//
// Returns false on any error — entitlement checks must never throw to callers.
export async function checkEntitlement(
  orgId: string,
  pkg: ActivatedServiceType,
  locationId?: string
): Promise<EntitlementResult> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("check_entitlement", {
      p_org_id:      orgId,
      p_package:     pkg,
      p_location_id: locationId ?? null
    });
    return {
      granted:    !error && data === true,
      package:    pkg,
      locationId: locationId ?? null
    };
  } catch {
    return { granted: false, package: pkg, locationId: locationId ?? null };
  }
}

// Returns a map of all entitlements for an org across all active subscriptions.
// Aggregates package keys from entitlements jsonb where status is active or past_due.
export async function getOrgEntitlements(
  orgId: string,
  locationId?: string
): Promise<Record<string, boolean>> {
  try {
    const supabase = createAdminClient();
    const query = supabase
      .from("subscriptions")
      .select("entitlements, scope, location_id")
      .eq("organization_id", orgId)
      .in("status", ["active", "past_due"]);

    const { data, error } = await query;
    if (error || !data) return {};

    const result: Record<string, boolean> = {};
    for (const row of data) {
      // Include org-scoped entitlements always; location-scoped only when matching
      if (
        row.scope === "organization" ||
        (row.scope === "location" && (!locationId || row.location_id === locationId))
      ) {
        const ents = (row.entitlements as Record<string, boolean>) ?? {};
        for (const [key, val] of Object.entries(ents)) {
          if (val === true) result[key] = true;
        }
      }
    }
    return result;
  } catch {
    return {};
  }
}
