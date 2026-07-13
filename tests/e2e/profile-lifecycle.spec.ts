import { expect, test, type Locator, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const NORTH_BRANCH_LOCATION_ID = "20000000-0000-0000-0000-000000000002";
const NORTH_BRANCH_SUBSCRIPTION_ID = "99000000-0000-0000-0000-000000000002";
const CRESTLINE_ORGANIZATION_ID = "10000000-0000-0000-0000-000000000001";

function getCleanupClient() {
  if (
    (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) &&
    existsSync(".env.local")
  ) {
    process.loadEnvFile(".env.local");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Profile lifecycle E2E cleanup requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

async function resetNorthBranchProfileState() {
  const supabase = getCleanupClient();
  const cleanupSteps = [
    "phone_routing_verifications",
    "phone_routing_setups",
    "activated_services",
    "managed_activations",
    "subscriptions",
    "business_ai_profiles",
    "email_outbox",
    "audit_logs"
  ] as const;

  for (const table of cleanupSteps) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("location_id", NORTH_BRANCH_LOCATION_ID);

    if (error) {
      throw new Error(`Could not reset North Branch ${table}: ${error.message}`);
    }
  }
}

async function createNorthBranchStandardCommitment() {
  const supabase = getCleanupClient();
  const { data: plan, error: planError } = await supabase
    .from("billing_plans")
    .select("id,plan_code,scope,entitlements_template")
    .eq("plan_code", "communication_hub_monthly")
    .single();
  if (planError) throw new Error(`Could not load Standard billing plan: ${planError.message}`);

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  const { error } = await supabase.from("subscriptions").insert({
    id: NORTH_BRANCH_SUBSCRIPTION_ID,
    organization_id: CRESTLINE_ORGANIZATION_ID,
    location_id: NORTH_BRANCH_LOCATION_ID,
    scope: plan.scope,
    plan_code: plan.plan_code,
    billing_plan_id: plan.id,
    status: "active",
    activated_at: now.toISOString(),
    current_period_start: now.toISOString(),
    current_period_end: periodEnd.toISOString(),
    entitlements: plan.entitlements_template
  });
  if (error) throw new Error(`Could not create North Branch Standard commitment: ${error.message}`);
}

test.beforeEach(async () => {
  await resetNorthBranchProfileState();
});

test.afterEach(async () => {
  await resetNorthBranchProfileState();
});

async function login(page: Page, email: string, password: string, admin = false) {
  await page.goto(admin ? "/admin/login" : "/login");
  if (admin) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
    await page.waitForURL(/\/admin\/business-profiles$/);
  } else {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/dashboard|business-ai-profile|get-started/);
  }
}

async function openProfileSection(page: Page, heading: string): Promise<Locator> {
  const section = page.locator("details").filter({
    has: page.getByRole("heading", { name: heading, exact: true })
  });
  await section.locator("summary").click();
  await expect(section).toHaveAttribute("open", "");
  return section;
}

function reviewLinkFor(admin: Page, businessName: string) {
  return admin.locator(
    `xpath=//p[normalize-space()=${JSON.stringify(businessName)}]/ancestor::div[.//a[normalize-space()="Review"]][1]//a[normalize-space()="Review"]`
  );
}

async function submitServerAction(page: Page, button: Locator) {
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === "POST",
    { timeout: 30_000 }
  );
  await button.click();
  const response = await responsePromise;
  expect(response.status()).toBeLessThan(400);
  return response;
}

async function recoverTransientWorkspaceLoad(page: Page) {
  const errorHeading = page.getByRole("heading", { name: "We could not load this workspace" });
  if (!(await errorHeading.isVisible())) return;

  // The customer error boundary exposes an intentional retry path for a
  // transient Supabase/PostgREST response. Exercise it once; a persistent
  // failure still reaches the normal assertions below and fails the test.
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(errorHeading).toHaveCount(0, { timeout: 15_000 });
}

test("profile draft and review stop at the verified phone-routing activation gate", async ({ browser }) => {
  test.setTimeout(180_000);
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await login(owner, "owner@crestline.local", "LocalOwner123!");
  await owner.goto("/business-ai-profile");
  await recoverTransientWorkspaceLoad(owner);
  await expect(owner).toHaveURL(/business-ai-profile/);

  await owner.locator("aside").locator('select[name="location_id"]').selectOption({
    label: "North Branch"
  });
  await owner.locator("aside").getByRole("button", { name: "Switch", exact: true }).click();
  await expect(owner.getByRole("heading", { name: "Start your Business AI Profile" })).toBeVisible();

  await owner.getByLabel("Business name").fill("Crestline North Branch");
  await submitServerAction(owner, owner.getByRole("button", { name: "Start managed activation" }));
  await owner.goto("/business-ai-profile?success=profile-created");
  await expect(owner.getByText("Managed activation started.", { exact: false })).toBeVisible();

  // The redesigned editor is structured and package-aware. North Branch has
  // no location subscription in the seed, so its editable boundary is Standard.
  await expect(owner.getByText("Standard AI profile", { exact: true })).toBeVisible();
  await expect(owner.getByRole("heading", { name: "Business Basics", exact: true }).last()).toBeVisible();
  await expect(owner.getByRole("heading", { name: "Approved Questions & Policies" })).toBeVisible();
  await expect(owner.getByText("Not needed for this package")).toHaveCount(2);

  await owner.getByLabel("Business phone number").fill("415-555-0199");
  await owner.getByRole("combobox", { name: "Primary goal" }).selectOption("Capture more leads");
  await owner.locator('textarea[name="greeting"]').fill("Thanks for calling Crestline North Branch.");

  const hours = await openProfileSection(owner, "Hours & Availability");
  await hours.locator('input[placeholder^="Day or range"]').fill("Monday-Friday");
  await hours.locator('input[placeholder^="Hours"]').fill("8:00 AM - 6:00 PM");
  await hours.locator('textarea[placeholder^="e.g., Collect the customer"]')
    .fill("Collect callback details and alert the team for urgent requests.");

  const services = await openProfileSection(owner, "Services & Coverage");
  await services.getByPlaceholder("Service name").fill("Initial consultation");
  await services.getByPlaceholder("e.g., Downtown Atlanta, Buckhead").fill("North County");

  const handling = await openProfileSection(owner, "Customer Handling");
  await handling.getByLabel("Quote or estimate request").check();
  await handling.getByLabel("After-hours urgent request").check();

  const team = await openProfileSection(owner, "Team Alerts");
  await team.getByRole("button", { name: "Add team member" }).click();
  await team.getByPlaceholder("Name").fill("Nina Brooks");
  await team.locator("select").first().selectOption("Manager");
  await team.getByPlaceholder("Email address").fill("manager@crestline.local");
  await team.getByLabel("Primary contact").check();

  await owner.locator('textarea[name="change_summary"]').fill("Initial North Branch profile");
  await submitServerAction(owner, owner.getByRole("button", { name: "Save draft" }).first());
  await owner.reload();
  await expect(owner.getByLabel("Business phone number")).toHaveValue("415-555-0199");
  await expect(owner.locator('textarea[name="greeting"]')).toHaveValue("Thanks for calling Crestline North Branch.");

  await submitServerAction(owner, owner.getByRole("button", { name: "Submit profile update" }).first());
  await owner.goto("/business-ai-profile?success=submitted");
  await expect(owner.getByText("Profile update submitted for managed review.", { exact: false })).toBeVisible({
    timeout: 30_000
  });
  await expect(owner.getByRole("heading", { name: "Business AI Profile is under review" })).toBeVisible();
  await expect(owner.getByRole("button", { name: "Save draft" })).toHaveCount(0);

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await login(admin, "admin@bacc.local", "LocalAdmin123!", true);

  const firstReviewHref = await reviewLinkFor(admin, "Crestline North Branch").getAttribute("href");
  expect(firstReviewHref).toBeTruthy();
  await admin.goto(firstReviewHref!);
  await expect(admin.getByRole("heading", { name: "Review Decision" })).toBeVisible();
  await admin.locator('textarea[name="rejection_reason"]').fill("Add the after-hours escalation path.");
  await submitServerAction(admin, admin.getByRole("button", { name: "Reject with reason" }));
  await admin.goto("/admin/business-profiles?success=rejected");
  await expect(admin.getByText("Profile revision rejected", { exact: false })).toBeVisible();

  await owner.goto("/business-ai-profile");
  await recoverTransientWorkspaceLoad(owner);
  await expect(owner.getByText("Business AI Profile needs updates", { exact: true })).toBeVisible();
  await expect(owner.getByText("Add the after-hours escalation path.", { exact: true })).toBeVisible();
  await submitServerAction(
    owner,
    owner.getByRole("button", { name: /Create new Business AI Profile draft/ })
  );
  await owner.goto("/business-ai-profile?success=draft-created");
  await expect(owner.getByText("New draft created from the previous version.", { exact: true })).toBeVisible();

  const revisedHandling = await openProfileSection(owner, "Customer Handling");
  await revisedHandling.locator('textarea[placeholder^="Any other escalation triggers"]')
    .fill("After-hours emergencies go to the on-call manager.");
  await owner.locator('textarea[name="change_summary"]').fill("Added after-hours escalation path");
  await submitServerAction(owner, owner.getByRole("button", { name: "Submit profile update" }).first());
  await owner.goto("/business-ai-profile?success=submitted");
  await expect(owner.getByRole("heading", { name: "Business AI Profile is under review" })).toBeVisible();

  // Final approval must bind to one exact, service-eligible location package.
  // The commitment is inserted only now so the earlier no-subscription editor
  // fallback remains part of this journey.
  await createNorthBranchStandardCommitment();

  await admin.goto("/admin/business-profiles");
  const secondReviewHref = await reviewLinkFor(admin, "Crestline North Branch").getAttribute("href");
  expect(secondReviewHref).toBeTruthy();
  await admin.goto(secondReviewHref!);
  await expect(admin.getByRole("heading", { name: "Review Decision" })).toBeVisible();
  const reviewUrl = admin.url();
  await submitServerAction(admin, admin.getByRole("button", { name: "Approve revision" }));
  await admin.goto("/admin/business-profiles?success=approved");
  await expect(admin.getByText("Profile revision approved", { exact: false })).toBeVisible();

  // Approval creates an exact-subscription activation target, but the UI does
  // not expose the mutation at all until reviewed phone evidence is complete.
  await admin.goto(reviewUrl);
  await expect(admin.getByRole("heading", { name: "Activation checks incomplete" })).toBeVisible();
  await expect(admin.getByRole("heading", { name: "Manual Activation" })).toHaveCount(0);
  await expect(admin.getByRole("button", { name: "Activate verified setup" })).toHaveCount(0);
  await expect(admin.getByText("Service marked live.", { exact: false })).toHaveCount(0);

  await owner.goto("/business-ai-profile");
  await recoverTransientWorkspaceLoad(owner);
  await expect(owner.getByText("activation pending", { exact: true }).first()).toBeVisible();
  await expect(owner.getByText("Approved", { exact: true }).first()).toBeVisible();

  await ownerContext.close();
  await adminContext.close();
});
