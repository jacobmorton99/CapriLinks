"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { resolveSelfServeBusinessCategory } from "@/lib/onboarding/self-serve-categories.mjs";

export type OnboardingActionState = { message: string; error: boolean };

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function selectedPackage(value: string): "standard" | "pro" | null {
  return value === "standard" ? value : null;
}

export async function completeOnboardingSetupAction(
  _previousState: OnboardingActionState,
  formData: FormData
): Promise<OnboardingActionState> {
  const setupPackage = selectedPackage(text(formData, "selected_package"));
  if (!setupPackage) {
    return { message: "Only the current managed Standard AI Receptionist release can enter onboarding. Pro and Enterprise require a conversation and cannot enter payment.", error: true };
  }
  const businessName = text(formData, "business_name");
  const phone = text(formData, "business_phone");
  const category = resolveSelfServeBusinessCategory(text(formData, "business_category"));
  const serviceArea = text(formData, "service_area");
  const timezone = text(formData, "timezone");
  const primaryFocus = text(formData, "primary_focus");
  const leadHandling = text(formData, "lead_handling");
  const tone = text(formData, "tone");
  const afterHours = text(formData, "after_hours");

  if (!businessName || !phone || !serviceArea || !timezone) {
    return { message: "Complete the business basics before continuing.", error: true };
  }
  if (!category) {
    return {
      message: "That business category is not available in self-serve setup yet. Contact CapriLinks for a reviewed launch path.",
      error: true
    };
  }
  if (!primaryFocus || !leadHandling || !tone || !afterHours) {
    return { message: "Choose the AI system preferences before reviewing setup.", error: true };
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return { message: "Please create an account or sign in before setup.", error: true };

  const { data: setup, error: setupError } = await supabase.rpc("complete_customer_onboarding_setup", {
    p_selected_package: setupPackage,
    p_business_name: businessName,
    p_business_phone: phone,
    p_business_category: category.value,
    p_service_area: serviceArea,
    p_timezone: timezone,
    p_primary_focus: primaryFocus,
    p_lead_handling: leadHandling,
    p_tone: tone,
    p_after_hours: afterHours
  });
  if (setupError) return { message: setupError.message, error: true };

  const result = setup as { selected_package?: "standard" } | null;
  const completedPackage = selectedPackage(result?.selected_package ?? "");
  if (!completedPackage) {
    return { message: "Setup completed without a valid package selection.", error: true };
  }

  redirect(`/billing?plan=${completedPackage}&setup=ready`);
}
