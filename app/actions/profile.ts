"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { mapRevision } from "@/lib/profile";
import { getCurrentWorkspace } from "@/lib/workspace";
import {
  notifyActivationApproved,
  notifyActivationRejected,
  notifyProfileReviewRequested
} from "@/lib/profile/lifecycle-emails";
import {
  faqsFromForm,
  formatFaqs,
  formatHours,
  formatKnowledgeSources,
  formatPolicies,
  formatServices,
  formatStaff,
  hoursFromForm,
  knowledgeSourcesFromForm,
  policiesFromForm,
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

export async function saveStandardEssentialsAction(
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
    return { message: "Standard essentials are not available in this workspace.", error: true };
  }
  if (revision.status !== "draft") {
    return { message: "This setup is already submitted. Create a new draft to change essentials.", error: true };
  }

  const mapped = mapRevision(revision as unknown as Record<string, unknown>);
  const businessName = String(formData.get("business_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const serviceArea = String(formData.get("service_area") ?? "").trim();
  const contactName = String(formData.get("contact_name") ?? "").trim();
  const contactEmail = String(formData.get("contact_email") ?? "").trim();
  const contactMobile = String(formData.get("contact_mobile") ?? "").trim();
  const alertDestination = String(formData.get("alert_destination") ?? "").trim();
  const routingInstruction = String(formData.get("routing_instruction") ?? "").trim();
  const missedCallFollowUp = formData.get("missed_call_follow_up") === "on";
  const phoneAuthorization = formData.get("phone_authorization") === "on";
  const complianceAccepted = formData.get("compliance_accepted") === "on";

  if (!businessName || !phone || !category || !serviceArea || !contactName || !contactEmail || !contactMobile) {
    return { message: "Business basics and the alert contact are required for Standard activation.", error: true };
  }
  if (!missedCallFollowUp || !phoneAuthorization || !complianceAccepted) {
    return { message: "Please confirm missed-call follow-up, phone authorization, and compliance before saving.", error: true };
  }

  const goalLines = mapped.primaryGoal
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !line.toLowerCase().startsWith("business category:"));
  const primaryGoal = appendUnique(["Capture more leads", `Business category: ${category}`], goalLines).join("\n");

  const services = mapped.services.length > 0
    ? mapped.services
    : [{ name: category, description: "Primary business category for Standard activation." }];
  const serviceAreas = serviceAreasFromForm(serviceArea);
  const staff = [
    {
      name: contactName,
      role: "Primary contact - lead alerts",
      email: contactEmail,
      phone: contactMobile
    },
    ...mapped.staffDirectory.filter((member) => member.email !== contactEmail && member.phone !== contactMobile)
  ];

  const communicationRules = appendUnique(mapped.communicationRules, [
    "Standard: missed-call follow-up confirmed",
    `Standard alert destination: ${alertDestination || contactMobile || contactEmail}`,
    "Customer confirmed they own or are authorized to use the business phone number",
    "Customer accepted consent and communication compliance responsibility"
  ]);
  const escalationRules = appendUnique(mapped.escalationRules, [
    routingInstruction ? `Basic handoff: ${routingInstruction}` : "Basic handoff: Send missed-call lead alerts to the primary contact."
  ]);

  const businessInformation = serializeBusinessIdentity({
    businessName,
    legalName: mapped.businessIdentity.legalName,
    websiteUrl: mapped.businessIdentity.websiteUrl,
    phone,
    address: mapped.businessIdentity.address
  });

  const { error: saveError } = await supabase.rpc("save_business_ai_profile_draft", {
    revision_id: revisionId,
    primary_goal: primaryGoal,
    greeting: mapped.greeting,
    business_information: businessInformation,
    hours: hoursFromForm(formatHours(mapped.hours)),
    services: servicesFromForm(formatServices(services)),
    service_areas: serviceAreas,
    faqs: faqsFromForm(formatFaqs(mapped.faqs)),
    policies: policiesFromForm(formatPolicies(mapped.policies)),
    staff_directory: staffFromForm(formatStaff(staff)),
    communication_rules: communicationRules,
    escalation_rules: escalationRules,
    lead_qualification_rules: mapped.leadQualificationRules,
    workflow_rules: mapped.workflowRules,
    scheduling_rules: mapped.schedulingRules,
    crm_rules: mapped.crmRules,
    knowledge_sources: knowledgeSourcesFromForm(formatKnowledgeSources(mapped.knowledgeSources)),
    change_summary: "Updated Standard activation essentials."
  });
  if (saveError) return { message: saveError.message, error: true };

  revalidatePath("/activation");
  revalidatePath("/dashboard");
  revalidatePath("/business-ai-profile");
  return { message: "Standard essentials saved. Next, connect missed-call forwarding and place a test call.", error: false };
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
    .select("organization_id,location_id,status")
    .eq("id", revisionId)
    .single();
  if (revisionError || !revision || revision.organization_id !== current.organizationId || revision.location_id !== current.locationId) {
    return { message: "Profile revision is not available in this workspace.", error: true };
  }

  const businessInformation = serializeBusinessIdentity({
    businessName: String(formData.get("business_name") ?? "").trim(),
    legalName: String(formData.get("legal_name") ?? "").trim(),
    websiteUrl: String(formData.get("website_url") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    address: String(formData.get("address") ?? "").trim()
  });

  const { error: saveError } = await supabase.rpc("save_business_ai_profile_draft", {
    revision_id: revisionId,
    primary_goal: String(formData.get("primary_goal") ?? ""),
    greeting: String(formData.get("greeting") ?? ""),
    business_information: businessInformation,
    hours: hoursFromForm(formData.get("hours")),
    services: servicesFromForm(formData.get("services")),
    service_areas: serviceAreasFromForm(formData.get("service_areas")),
    faqs: faqsFromForm(formData.get("faqs")),
    policies: policiesFromForm(formData.get("policies")),
    staff_directory: staffFromForm(formData.get("staff_directory")),
    communication_rules: lines(formData, "communication_rules"),
    escalation_rules: lines(formData, "escalation_rules"),
    lead_qualification_rules: lines(formData, "lead_qualification_rules"),
    workflow_rules: lines(formData, "workflow_rules"),
    scheduling_rules: lines(formData, "scheduling_rules"),
    crm_rules: lines(formData, "crm_rules"),
    knowledge_sources: knowledgeSourcesFromForm(formData.get("knowledge_sources")),
    change_summary: String(formData.get("change_summary") ?? "")
  });
  if (saveError) return { message: saveError.message, error: true };

  if (intent === "submit") {
    const { error: submitError } = await supabase.rpc("submit_business_ai_profile_revision", { revision_id: revisionId });
    if (submitError) return { message: submitError.message, error: true };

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
