"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { serializeBusinessIdentity, serviceAreasFromForm } from "@/lib/profile-schema";

export type OnboardingActionState = { message: string; error: boolean };

const PACKAGE_VALUES = new Set(["standard", "pro", "pro_plus"]);

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function selectedPackage(value: string) {
  return PACKAGE_VALUES.has(value) ? value : "standard";
}

function greetingForTone(businessName: string, tone: string) {
  switch (tone) {
    case "Friendly":
      return `Hi, thanks for reaching out to ${businessName}. I can help capture your request and make sure the right person follows up.`;
    case "Direct and simple":
      return `Thanks for contacting ${businessName}. Please share what you need and the team will follow up.`;
    case "Warm and helpful":
      return `Hi, thanks for reaching out to ${businessName}. I am here to help get your request to the right person as quickly as possible.`;
    default:
      return `Thank you for contacting ${businessName}. I can help collect your request and route it to the team.`;
  }
}

export async function completeOnboardingSetupAction(
  _previousState: OnboardingActionState,
  formData: FormData
): Promise<OnboardingActionState> {
  const setupPackage = selectedPackage(text(formData, "selected_package"));
  const businessName = text(formData, "business_name");
  const phone = text(formData, "business_phone");
  const category = text(formData, "business_category");
  const serviceArea = text(formData, "service_area");
  const timezone = text(formData, "timezone");
  const primaryFocus = text(formData, "primary_focus");
  const leadHandling = text(formData, "lead_handling");
  const tone = text(formData, "tone");
  const afterHours = text(formData, "after_hours");

  if (!businessName || !phone || !category || !serviceArea || !timezone) {
    return { message: "Complete the business basics before continuing.", error: true };
  }
  if (!primaryFocus || !leadHandling || !tone || !afterHours) {
    return { message: "Choose the AI system preferences before reviewing setup.", error: true };
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return { message: "Please create an account or sign in before setup.", error: true };

  const { data: foundation, error: foundationError } = await supabase.rpc("create_customer_foundation", {
    org_name: businessName,
    location_name: businessName,
    business_name: businessName
  });
  if (foundationError) return { message: foundationError.message, error: true };

  const result = foundation as { location_id?: string; business_ai_profile_id?: string } | null;
  const locationId = result?.location_id;
  const profileId = result?.business_ai_profile_id;
  if (!locationId || !profileId) {
    return { message: "Setup was created, but the profile draft could not be found.", error: true };
  }

  await supabase.from("locations").update({ timezone, phone }).eq("id", locationId);

  const { data: profile, error: profileError } = await supabase
    .from("business_ai_profiles")
    .select("working_revision_id")
    .eq("id", profileId)
    .single();
  if (profileError || !profile?.working_revision_id) {
    return { message: profileError?.message ?? "Profile draft could not be loaded.", error: true };
  }

  const communicationRules = [
    `Onboarding selected package: ${setupPackage}`,
    `AI system focus: ${primaryFocus}`,
    `Lead handling preference: ${leadHandling}`,
    `Tone preference: ${tone}`,
    `After-hours preference: ${afterHours}`
  ];

  const { error: saveError } = await supabase.rpc("save_business_ai_profile_draft", {
    revision_id: profile.working_revision_id,
    primary_goal: [`Capture more leads`, `Business category: ${category}`, `Initial focus: ${primaryFocus}`].join("\n"),
    greeting: greetingForTone(businessName, tone),
    business_information: serializeBusinessIdentity({
      businessName,
      legalName: "",
      websiteUrl: "",
      phone,
      address: ""
    }),
    hours: [],
    services: [{ name: category, description: "Business category captured during setup." }],
    service_areas: serviceAreasFromForm(serviceArea),
    faqs: [],
    policies: [],
    staff_directory: [],
    communication_rules: communicationRules,
    escalation_rules: [`After hours: ${afterHours}`, `Lead routing: ${leadHandling}`],
    lead_qualification_rules: [],
    workflow_rules: [],
    scheduling_rules: [],
    crm_rules: [],
    knowledge_sources: [],
    change_summary: "Initial lightweight setup completed before payment."
  });
  if (saveError) return { message: saveError.message, error: true };

  redirect(`/billing?plan=${setupPackage}&setup=ready`);
}
