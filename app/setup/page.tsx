import { PackageOnboardingExperience } from "@/components/package-onboarding-experience";
import { PublicPage } from "@/components/public-shell";
import { SavePlanSelection } from "@/components/save-plan-selection";
import { pricingPlans, type PlanSlug } from "@/lib/site-data";

function normalizePlan(value: string | undefined): PlanSlug {
  return pricingPlans.find((plan) => plan.slug === value)?.slug ?? "standard";
}

export default async function SetupPage({
  searchParams
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  const selectedPlan = normalizePlan(plan);

  return (
    <PublicPage>
      <SavePlanSelection planSlug={selectedPlan} />
      <PackageOnboardingExperience planSlug={selectedPlan} />
    </PublicPage>
  );
}
