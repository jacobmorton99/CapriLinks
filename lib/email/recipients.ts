import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export interface EmailRecipient {
  email: string;
  name?: string;
}

// Resolves the billing/activation contact for an organization: prefers
// organizations.billing_email, falls back to the active owner's account email.
// Returns null when neither is available — callers must skip sending, not throw.
export async function getOrganizationRecipient(organizationId: string): Promise<EmailRecipient | null> {
  const supabase = createAdminClient();

  const { data: org } = await supabase
    .from("organizations")
    .select("billing_email")
    .eq("id", organizationId)
    .single();
  if (org?.billing_email) return { email: org.billing_email };

  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("user_id")
    .eq("organization_id", organizationId)
    .eq("role", "owner")
    .eq("status", "active")
    .limit(1)
    .maybeSingle();
  if (!membership) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("email, full_name")
    .eq("id", membership.user_id)
    .single();
  if (!profile?.email) return null;

  return { email: profile.email, name: profile.full_name ?? undefined };
}

// Resolves a platform admin/operations recipient for internal review notifications
// (e.g. profile review requests). Returns null when no platform admin exists yet.
export async function getProfileReviewRecipient(): Promise<EmailRecipient | null> {
  const supabase = createAdminClient();

  const { data: roleRow } = await supabase
    .from("user_platform_roles")
    .select("user_id")
    .in("role", ["platform_admin", "operations"])
    .order("granted_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!roleRow) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("email, full_name")
    .eq("id", roleRow.user_id)
    .single();
  if (!profile?.email) return null;

  return { email: profile.email, name: profile.full_name ?? undefined };
}
