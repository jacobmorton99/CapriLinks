import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { buildAppUrl } from "@/lib/email/links";
import { getOrganizationRecipient, getProfileReviewRecipient } from "@/lib/email/recipients";
import { sendActivationApproved, sendActivationRejected, sendProfileReviewRequested } from "@/lib/email/senders";

// Notifies the platform review team that a customer has submitted a profile
// revision for review. Never throws — email failure must not block submission.
export async function notifyProfileReviewRequested(params: {
  revisionId: string;
  organizationId: string;
  organizationName: string;
  locationId: string;
  locationName: string;
}): Promise<void> {
  try {
    const reviewer = await getProfileReviewRecipient();
    if (!reviewer) return;

    await sendProfileReviewRequested({
      revisionId:       params.revisionId,
      recipientEmail:   reviewer.email,
      organizationName: params.organizationName,
      locationName:     params.locationName,
      reviewerName:     reviewer.name ?? "Reviewer",
      reviewUrl:        buildAppUrl(`/admin/business-profiles/${params.revisionId}`),
      organizationId:   params.organizationId,
      locationId:       params.locationId
    });
  } catch {
    // Never block profile submission on email failure
  }
}

async function getRevisionContext(revisionId: string) {
  const supabase = createAdminClient();
  const { data: revision } = await supabase
    .from("business_ai_profile_revisions")
    .select("organization_id, location_id")
    .eq("id", revisionId)
    .single();
  if (!revision) return null;

  const [{ data: org }, { data: location }] = await Promise.all([
    supabase.from("organizations").select("name").eq("id", revision.organization_id).single(),
    supabase.from("locations").select("name").eq("id", revision.location_id).single()
  ]);

  return {
    organizationId:   revision.organization_id,
    organizationName: org?.name ?? "your organization",
    locationId:        revision.location_id,
    locationName:      location?.name ?? "your location"
  };
}

// Notifies the customer that their submitted profile revision was approved.
// Never throws — email failure must not block the approval transition.
export async function notifyActivationApproved(revisionId: string): Promise<void> {
  try {
    const context = await getRevisionContext(revisionId);
    if (!context) return;

    const recipient = await getOrganizationRecipient(context.organizationId);
    if (!recipient) return;

    await sendActivationApproved({
      activationId:     revisionId,
      recipientEmail:   recipient.email,
      organizationName: context.organizationName,
      locationName:     context.locationName,
      dashboardUrl:     buildAppUrl("/activation"),
      organizationId:   context.organizationId,
      locationId:       context.locationId
    });
  } catch {
    // Never block the approval transition on email failure
  }
}

// Notifies the customer that their submitted profile revision was rejected,
// including the rejection reason. Never throws — email failure must not block
// the rejection transition.
export async function notifyActivationRejected(revisionId: string, reason: string): Promise<void> {
  try {
    const context = await getRevisionContext(revisionId);
    if (!context) return;

    const recipient = await getOrganizationRecipient(context.organizationId);
    if (!recipient) return;

    await sendActivationRejected({
      activationId:   revisionId,
      recipientEmail: recipient.email,
      locationName:   context.locationName,
      reason,
      supportUrl:     buildAppUrl("/activation"),
      organizationId: context.organizationId,
      locationId:     context.locationId
    });
  } catch {
    // Never block the rejection transition on email failure
  }
}
