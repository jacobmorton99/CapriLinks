"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { isRetiredLegacyPlanCode, planSlugFromCode } from "@/lib/package-identity";
import { mapRevision } from "@/lib/profile";
import { getCurrentWorkspace } from "@/lib/workspace";
import {
  notifyActivationApproved,
  notifyActivationRejected,
  notifyProfileReviewRequested
} from "@/lib/profile/lifecycle-emails";
import { submitProfileRevisionForReview } from "@/lib/profile-review-agent/submission";
import {
  faqsFromForm,
  hoursFromForm,
  knowledgeSourcesFromForm,
  policiesFromForm,
  ProfileIdSidecarError,
  serializeBusinessIdentity,
  serviceAreasFromForm,
  servicesFromForm,
  staffFromForm
} from "@/lib/profile-schema";

export type ProfileActionState = { message: string; error: boolean };

function lines(formData: FormData, key: string) {
  return String(formData.get(key) ?? "")
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);
}

function appendUnique(items: string[], additions: string[]) {
  const seen = new Set(items.map((item) => item.trim().toLowerCase()).filter(Boolean));
  const output = [...items];
  for (const addition of additions) {
    const value = addition.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(value);
  }
  return output;
}

export async function saveLaunchConfirmationsAction(
  _previousState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const supabase = await createClient();
  const { current } = await getCurrentWorkspace();
  const revisionId = String(formData.get("revision_id") ?? "");

  const { data: revision, error: revisionError } = await supabase
    .from("business_ai_profile_revisions")
    .select("*")
    .eq("id", revisionId)
    .single();
  if (revisionError || !revision || revision.organization_id !== current.organizationId || revision.location_id !== current.locationId) {
    return { message: "Launch confirmations are not available in this workspace.", error: true };
  }
  if (revision.status !== "draft") {
    return { message: "This setup is already submitted. Create a new draft to change confirmations.", error: true };
  }

  const mapped = mapRevision(revision as unknown as Record<string, unknown>);
  const phoneRoutingAuthorized = formData.get("phone_routing_authorized") === "on";
  const phoneAuthorization = formData.get("phone_authorization") === "on";
  const complianceAccepted = formData.get("compliance_accepted") === "on";

  if (!phoneRoutingAuthorized || !phoneAuthorization || !complianceAccepted) {
    return { message: "Please confirm the reviewed phone route, phone authorization, and compliance before saving.", error: true };
  }

  const communicationRules = appendUnique(mapped.communicationRules, [
    "Managed setup: reviewed phone routing authorized",
    "Customer confirmed they own or are authorized to use the business phone number",
    "Customer accepted consent and communication compliance responsibility"
  ]);

  const { error: saveError } = await supabase.rpc("save_business_ai_profile_draft", {
    revision_id: revisionId,
    primary_goal: mapped.primaryGoal,
    greeting: mapped.greeting,
    business_information: serializeBusinessIdentity(mapped.businessIdentity),
    hours: mapped.hours,
    services: mapped.services,
    service_areas: mapped.serviceAreas,
    faqs: mapped.faqs,
    policies: mapped.policies,
    staff_directory: mapped.staffDirectory,
    communication_rules: communicationRules,
    escalation_rules: mapped.escalationRules,
    lead_qualification_rules: mapped.leadQualificationRules,
    workflow_rules: mapped.workflowRules,
    scheduling_rules: mapped.schedulingRules,
    crm_rules: mapped.crmRules,
    knowledge_sources: mapped.knowledgeSources,
    change_summary: "Confirmed managed activation launch requirements."
  });
  if (saveError) return { message: saveError.message, error: true };

  revalidatePath("/activation");
  revalidatePath("/dashboard");
  revalidatePath("/business-ai-profile");
  return { message: "Launch confirmations saved. Next, complete the reviewed phone-routing and verification steps.", error: false };
}

export async function profileEditorAction(
  _previousState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const supabase = await createClient();
  const { current } = await getCurrentWorkspace();
  const revisionId = String(formData.get("revision_id") ?? "");
  const intent = String(formData.get("intent") ?? "save");

  const { data: revision, error: revisionError } = await supabase
    .from("business_ai_profile_revisions")
    .select("*")
    .eq("id", revisionId)
    .single();
  if (revisionError || !revision || revision.organization_id !== current.organizationId || revision.location_id !== current.locationId) {
    return { message: "Profile revision is not available in this workspace.", error: true };
  }
  const existingRevision = mapRevision(revision as unknown as Record<string, unknown>);
  const packageSlug = planSlugFromCode(current.planCode) ?? "standard";
  // Mirrors components/profile-editor.tsx's derivation exactly — this is the
  // authoritative re-derivation deciding which submitted fields are trusted,
  // so it must match the client's gating or a legitimate edit gets silently
  // discarded (or a forged one accepted). See that file's comments for why
  // old-Pro fields now unlock at "standard" and old-Pro+ fields at "pro", and
  // why a retired-legacy plan code must not inherit the new elevated Standard.
  const isRetiredLegacy = isRetiredLegacyPlanCode(current.planCode);
  const includesPro = !isRetiredLegacy && (packageSlug === "standard" || packageSlug === "pro");
  const includesProPlus = !isRetiredLegacy && packageSlug === "pro";

  const businessInformation = serializeBusinessIdentity({
    businessName: String(formData.get("business_name") ?? "").trim(),
    legalName: String(formData.get("legal_name") ?? "").trim(),
    websiteUrl: String(formData.get("website_url") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    address: String(formData.get("address") ?? "").trim()
  });

  // Parse every repeater field (and its _ids sidecar) BEFORE calling the
  // save RPC. A malformed sidecar throws ProfileIdSidecarError — caught
  // below to reject the whole save with the existing draft left untouched,
  // rather than saving content while silently losing or misattributing the
  // identity provenance records (Phase 2b) depend on. An omitted sidecar
  // (undefined) is not an error and never reaches this catch.
  let hours, services, serviceAreas, faqs, policies, staffDirectory, knowledgeSources;
  try {
    hours = hoursFromForm(formData.get("hours"), formData.get("hours_ids"));
    services = servicesFromForm(formData.get("services"), formData.get("services_ids"));
    serviceAreas = serviceAreasFromForm(formData.get("service_areas"), formData.get("service_areas_ids"));
    faqs = faqsFromForm(formData.get("faqs"), formData.get("faqs_ids"));
    policies = policiesFromForm(formData.get("policies"), formData.get("policies_ids"));
    staffDirectory = staffFromForm(formData.get("staff_directory"), formData.get("staff_directory_ids"));
    knowledgeSources = knowledgeSourcesFromForm(formData.get("knowledge_sources"), formData.get("knowledge_sources_ids"));
  } catch (error) {
    if (error instanceof ProfileIdSidecarError) return { message: error.message, error: true };
    throw error;
  }

  const { error: saveError } = await supabase.rpc("save_business_ai_profile_draft", {
    revision_id: revisionId,
    primary_goal: String(formData.get("primary_goal") ?? ""),
    greeting: String(formData.get("greeting") ?? ""),
    business_information: businessInformation,
    hours,
    services,
    service_areas: serviceAreas,
    // Hidden inputs are not an authorization boundary. Preserve locked
    // higher-tier data on downgrade, but never accept forged edits to it.
    faqs: includesPro ? faqs : existingRevision.faqs,
    policies: includesPro ? policies : existingRevision.policies,
    staff_directory: staffDirectory,
    communication_rules: lines(formData, "communication_rules"),
    escalation_rules: lines(formData, "escalation_rules"),
    lead_qualification_rules: includesPro
      ? lines(formData, "lead_qualification_rules")
      : existingRevision.leadQualificationRules,
    workflow_rules: includesProPlus ? lines(formData, "workflow_rules") : existingRevision.workflowRules,
    scheduling_rules: includesProPlus ? lines(formData, "scheduling_rules") : existingRevision.schedulingRules,
    crm_rules: includesProPlus ? lines(formData, "crm_rules") : existingRevision.crmRules,
    knowledge_sources: includesProPlus ? knowledgeSources : existingRevision.knowledgeSources,
    change_summary: String(formData.get("change_summary") ?? "")
  });
  if (saveError) return { message: saveError.message, error: true };

  if (intent === "submit") {
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) {
      return { message: "Authentication required.", error: true };
    }
    const submission = await submitProfileRevisionForReview(
      supabase,
      revisionId,
      user.id
    );
    if (submission.status === "error") {
      return { message: submission.message, error: true };
    }

    await notifyProfileReviewRequested({
      revisionId,
      organizationId:   current.organizationId,
      organizationName: current.organizationName,
      locationId:       current.locationId,
      locationName:     current.locationName
    });

    revalidatePath("/business-ai-profile");
    revalidatePath("/activation");
    redirect("/business-ai-profile?success=submitted");
  }

  revalidatePath("/business-ai-profile");
  return { message: "Draft saved.", error: false };
}

export async function createProfileDraftAction(_previousState: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  const supabase = await createClient();
  const revisionId = String(formData.get("revision_id") ?? "");
  const { error } = await supabase.rpc("create_business_ai_profile_draft", { source_revision_id: revisionId });
  if (error) return { message: error.message, error: true };
  revalidatePath("/business-ai-profile");
  redirect("/business-ai-profile?success=draft-created");
}

export async function createLocationProfileAction(
  _previousState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const supabase = await createClient();
  const { current } = await getCurrentWorkspace();
  const businessName = String(formData.get("business_name") ?? "").trim();
  if (!businessName) return { message: "Business name is required.", error: true };
  const { error } = await supabase.rpc("create_business_ai_profile_for_location", {
    target_location_id: current.locationId,
    business_name: businessName
  });
  if (error) return { message: error.message, error: true };
  revalidatePath("/business-ai-profile");
  redirect("/business-ai-profile?success=profile-created");
}

export async function reviewProfileAction(_previousState: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  const supabase = await createClient();
  const revisionId = String(formData.get("revision_id") ?? "");
  const intent = String(formData.get("intent") ?? "");
  if (intent === "approve") {
    const { error } = await supabase.rpc("approve_business_ai_profile_revision", { revision_id: revisionId });
    if (error) return { message: error.message, error: true };
    await notifyActivationApproved(revisionId);
    revalidatePath("/admin/business-profiles");
    redirect("/admin/business-profiles?success=approved");
  } else if (intent === "reject") {
    const reason = String(formData.get("rejection_reason") ?? "");
    if (!reason.trim()) return { message: "Rejection reason is required.", error: true };
    const { error } = await supabase.rpc("reject_business_ai_profile_revision", { revision_id: revisionId, reason });
    if (error) return { message: error.message, error: true };
    await notifyActivationRejected(revisionId, reason);
    revalidatePath("/admin/business-profiles");
    redirect("/admin/business-profiles?success=rejected");
  }
  return { message: "Select a review decision.", error: true };
}

export async function activateProfileAction(_previousState: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  const supabase = await createClient();
  const profileId = String(formData.get("profile_id") ?? "");
  const { error } = await supabase.rpc("activate_business_ai_profile", { profile_id: profileId });
  if (error) return { message: error.message, error: true };
  revalidatePath("/admin/business-profiles");
  revalidatePath("/activation");
  redirect(`/admin/business-profiles/${String(formData.get("revision_id") ?? "")}?success=activated`);
}
