"use server";

import { randomBytes, createHash } from "node:crypto";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { canInviteUsers } from "@/lib/auth/permissions";
import { sendOrganizationInvitation } from "@/lib/email/senders";
import { buildAppUrl } from "@/lib/email/links";
import type { Database } from "@/lib/supabase/database.types";

type OrganizationRole = Database["public"]["Enums"]["organization_role"];

export type InvitationActionState = { message: string; error: boolean };
export const invitationActionInitialState: InvitationActionState = { message: "", error: false };

const INVITABLE_ROLES: OrganizationRole[] = ["admin", "manager", "staff"];
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function formatExpiry(date: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export async function inviteTeamMemberAction(
  _previousState: InvitationActionState,
  formData: FormData
): Promise<InvitationActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "") as OrganizationRole;
  const locationIds = formData.getAll("location_ids").map((value) => String(value));

  if (!email || !email.includes("@")) {
    return { message: "A valid email address is required.", error: true };
  }
  if (!INVITABLE_ROLES.includes(role)) {
    return { message: "Select a valid role to invite.", error: true };
  }
  if ((role === "manager" || role === "staff") && locationIds.length === 0) {
    return { message: "Select at least one location for manager and staff invitations.", error: true };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "You must be signed in to invite team members.", error: true };

  const { current: workspace } = await getCurrentWorkspace();
  if (!canInviteUsers(workspace.role)) {
    return { message: "Owner or admin access is required to invite team members.", error: true };
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

  const { data: invitationId, error } = await supabase.rpc("create_organization_invitation", {
    target_organization_id: workspace.organizationId,
    invitee_email: email,
    invitee_role: role,
    target_location_ids: role === "admin" ? [] : locationIds,
    invitation_token_hash: tokenHash,
    invitation_expires_at: expiresAt.toISOString()
  });

  if (error) {
    if (error.code === "23505") {
      return { message: "An active invitation already exists for this email.", error: true };
    }
    return { message: error.message, error: true };
  }

  try {
    await sendOrganizationInvitation({
      invitationId: String(invitationId),
      recipientEmail: email,
      organizationName: workspace.organizationName,
      invitationUrl: buildAppUrl(`/invitations/${rawToken}`),
      expiresAt: formatExpiry(expiresAt),
      organizationId: workspace.organizationId,
      actorUserId: user.id
    });
  } catch {
    // Email failure must never roll back the invitation that was already created.
  }

  revalidatePath("/settings");
  return { message: `Invitation sent to ${email}.`, error: false };
}

export async function revokeInvitationAction(
  _previousState: InvitationActionState,
  formData: FormData
): Promise<InvitationActionState> {
  const invitationId = String(formData.get("invitation_id") ?? "");
  if (!invitationId) return { message: "Invitation not found.", error: true };

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_organization_invitation", {
    target_invitation_id: invitationId
  });
  if (error) return { message: error.message, error: true };

  revalidatePath("/settings");
  return { message: "Invitation revoked.", error: false };
}

export async function acceptInvitationAction(
  _previousState: InvitationActionState,
  formData: FormData
): Promise<InvitationActionState> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { message: "Invitation token is missing.", error: true };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Sign in with the invited email address, then reopen this link.", error: true };

  const { error } = await supabase.rpc("accept_organization_invitation", { invitation_token: token });
  if (error) return { message: error.message, error: true };

  return { message: "Invitation accepted. You now have access to this organization.", error: false };
}
