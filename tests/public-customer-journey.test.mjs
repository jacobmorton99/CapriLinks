import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// Founder correction 2026-08-01: the public journey is four customer steps.
// The seven-stage list this replaced was CapriLinks' internal operational
// checklist exposed as marketing -- it made starting look harder than it is.
// The seven stages are retained as INTERNAL_ACTIVATION_STAGES for database,
// admin, support, and operational tracking only.
const PUBLIC_STAGE_TITLES = [
  "Choose Your Package",
  "Set Up Your Business",
  "Review and Test",
  "Activate CapriLinks"
];

const INTERNAL_STAGE_NAMES = [
  "Package selected",
  "Account created",
  "Payment confirmed",
  "Setup completed",
  "Configuration verified",
  "Customer approved",
  "Live"
];

test("the public customer journey is four customer steps, with seven stages kept internal", async () => {
  const [journey, progress] = await Promise.all([
    readSource("lib", "customer-journey.ts"),
    readSource("components", "customer-journey-progress.tsx")
  ]);
  const journeyBlock =
    journey.match(/export const PUBLIC_CUSTOMER_JOURNEY = \[([\s\S]*?)\] as const;/)?.[1] ?? "";
  const titles = [...journeyBlock.matchAll(/\btitle:\s*"([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(titles, PUBLIC_STAGE_TITLES);
  assert.match(progress, /PUBLIC_CUSTOMER_JOURNEY\.map\(\(stage, index\) =>/);
  assert.match(progress, /\{stage\.title\}/);

  // Operational stages the customer does not perform must not be marketed.
  assert.doesNotMatch(journeyBlock, /Experience CapriLinks|Approve Activation|Go Live/);
  // ...but must still exist internally for tracking.
  for (const stage of INTERNAL_STAGE_NAMES) {
    assert.match(journey, new RegExp(stage), `internal stage retained: ${stage}`);
  }
});

test("/setup delegates every valid package to PackageOnboardingExperience", async () => {
  const page = await readSource("app", "setup", "page.tsx");

  assert.match(
    page,
    /import \{ PackageOnboardingExperience \} from "@\/components\/package-onboarding-experience"/
  );
  assert.match(page, /pricingPlans\.find\(\(plan\) => plan\.slug === value\)\?\.slug \?\? "standard"/);
  assert.match(page, /<PackageOnboardingExperience planSlug=\{selectedPlan\} \/>/);
});

test("package review shows the package purpose, Workers, commercial terms, boundaries, and location rule", async () => {
  const src = await readSource("components", "package-onboarding-experience.tsx");
  const review =
    src.match(/function PackageReview\([\s\S]*?(?=\nfunction ContextualPreview\()/)?.[0] ?? "";

  for (const label of [
    "Package Review",
    "What the package does",
    "Included AI Workers",
    "Included usage",
    "Overage rules",
    "Main limitations",
    "Per-location rule"
  ]) {
    assert.match(review, new RegExp(label));
  }
  for (const expression of [
    "plan.publicFraming",
    "plan.monthly",
    "plan.setup",
    "plan.workers.map",
    "details.limitations.map",
    "ORDER_USAGE_DISCLOSURES.includedUsage",
    "ORDER_USAGE_DISCLOSURES.overage",
    "ORDER_USAGE_DISCLOSURES.billing",
    "PER_LOCATION_RULE"
  ]) {
    assert.ok(review.includes(expression), `package review must render ${expression}`);
  }
});

test("the live experience uses business context and previews a bounded customer request", async () => {
  const src = await readSource("components", "package-onboarding-experience.tsx");

  for (const field of [
    "Business name",
    "Industry",
    "City or service area",
    "Location being reviewed",
    "Number of locations",
    "Primary customer channel",
    "Current phone environment",
    "What should CapriLinks do?",
    "A real customer request"
  ]) {
    assert.match(src, new RegExp(field));
  }
  assert.match(src, /<ContextualPreview[\s\S]*businessName=\{businessName\}[\s\S]*customerRequest=\{customerRequest\}/);
  assert.match(src, /label="Customer request"[\s\S]*text=\{customerRequest\}/);
  assert.match(src, /\{businessName\}[\s\S]*\{locationName\}[\s\S]*\{serviceArea\}/);
  assert.match(src, /PACKAGE_COMMERCIAL_DETAILS\[planSlug\]\.limitations\[0\]/);
  assert.match(src, /Final wording, routing, tools, and boundaries come only from the approved Setup Brief and verified configuration/);
});

test("business fit confirms all five required dimensions before account creation", async () => {
  const src = await readSource("components", "package-onboarding-experience.tsx");
  const fitBlock = src.match(/function FitConfirmation\([\s\S]*?(?=\nfunction ReviewSection\()/)?.[0] ?? "";
  const rowsBlock = fitBlock.match(/const rows = \[([\s\S]*?)\n  \];/)?.[1] ?? "";
  const dimensions = [...rowsBlock.matchAll(/\blabel:\s*"([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(dimensions, [
    "Industry eligibility",
    "Supported channels",
    "Required systems",
    "Location count",
    "Package suitability"
  ]);
  assert.match(src, /plan\.selfServe && industryEligible && channelEligible && packageSuitable/);
  assert.match(fitBlock, /fit\.canCreateAccount \? \(/);
  assert.match(fitBlock, /href=\{`\/signup\?plan=\$\{planSlug\}`\}/);
  assert.match(fitBlock, /href=\{`\/contact\?interest=\$\{planSlug\}&path=business-fit`\}/);
});

test("signup collects name, business name, email, phone, and password", async () => {
  const [page, card] = await Promise.all([
    readSource("app", "signup", "page.tsx"),
    readSource("components", "auth-card.tsx")
  ]);
  const inputIds = [...card.matchAll(/\bid="auth-([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(inputIds, ["full-name", "business-name", "email", "phone", "password"]);
  assert.match(page, /<AuthCard[\s\S]*mode="signup"/);
  assert.match(card, /full_name: fullName/);
  assert.match(card, /business_name: businessName/);
  assert.match(card, /\bphone,/);
  assert.match(card, /signUp\(\{[\s\S]*email,[\s\S]*password,/);
});

// "Enterprise" superseded "Pro+" as the contact-gated public tier 2026-07-27
// (docs/caprilinks-phase0-reconciliation-2026-07.md §2).
test("Enterprise stays contact-gated at signup and onboarding, not at package review", async () => {
  const [signup, onboarding, experience] = await Promise.all([
    readSource("app", "signup", "page.tsx"),
    readSource("app", "onboarding", "page.tsx"),
    readSource("components", "package-onboarding-experience.tsx")
  ]);

  for (const source of [signup, onboarding]) {
    assert.match(source, /if \(plan === "(?:pro_plus|enterprise)" \|\| plan === "(?:pro_plus|enterprise)"\) redirect\("\/contact\?interest=enterprise"\)/);
  }
  assert.match(experience, /Enterprise can be reviewed and experienced here/);
  assert.match(experience, /then moves to a scoped conversation instead of self-serve checkout/);
});

test("per-location and usage terms remain explicit from package review through payment", async () => {
  const [journey, experience, billing, onboarding] = await Promise.all([
    readSource("lib", "customer-journey.ts"),
    readSource("components", "package-onboarding-experience.tsx"),
    readSource("app", "(customer)", "billing", "page.tsx"),
    readSource("components", "onboarding-form.tsx")
  ]);

  assert.match(
    journey,
    /Each location has one Business AI Profile, one subscription, one activation, and one Worker configuration set/
  );
  assert.match(journey, /includedUsage:[\s\S]*order you review before payment/);
  assert.match(journey, /overage:[\s\S]*same order before payment/);
  assert.match(journey, /billing:[\s\S]*apply to one location/);

  for (const expression of [
    "ORDER_USAGE_DISCLOSURES.includedUsage",
    "ORDER_USAGE_DISCLOSURES.overage",
    "ORDER_USAGE_DISCLOSURES.billing",
    "PER_LOCATION_RULE"
  ]) {
    assert.ok(experience.includes(expression), `package review must render ${expression}`);
    assert.ok(billing.includes(expression), `payment review must render ${expression}`);
  }
  assert.match(onboarding, /\{PER_LOCATION_RULE\}/);
  assert.match(onboarding, /Confirm the one location this \$\{packageLabel\} order covers/);
});

test("the customer portal exposes a location-scoped Usage page and distinguishes activity from billing meters", async () => {
  const [shell, usage] = await Promise.all([
    readSource("components", "customer-shell.tsx"),
    readSource("app", "(customer)", "(product)", "usage", "page.tsx")
  ]);

  assert.match(shell, /\{ href: "\/usage",\s+label: "Usage",\s+icon: Gauge \}/);
  assert.match(shell, /const PRODUCT_ROUTES = new Set\(\[[\s\S]*"\/usage"/);
  assert.match(usage, /title="Usage"/);
  assert.match(usage, /getPortalQueryContext\(\)/);
  assert.ok(
    (usage.match(/\.eq\("location_id", workspace\.locationId\)/g) ?? []).length >= 5,
    "all operational usage counts must be scoped to the selected location"
  );
  for (const label of [
    "Conversations started",
    "Messages recorded",
    "Leads created",
    "Notifications created",
    "Tasks created"
  ]) {
    assert.match(usage, new RegExp(label));
  }
  assert.match(usage, /Operational, not billable/);
  assert.match(usage, /not an invoice meter, an included-allowance balance, or[\s\S]*an overage calculation/);
  assert.match(usage, /\{ORDER_USAGE_DISCLOSURES\.includedUsage\}/);
  assert.match(usage, /\{ORDER_USAGE_DISCLOSURES\.overage\}/);
  assert.match(usage, /\{ORDER_USAGE_DISCLOSURES\.billing\}/);
  assert.match(usage, /<Link href="\/billing">Review billing<\/Link>/);
});
