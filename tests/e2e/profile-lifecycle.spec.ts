import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, password: string, admin = false) {
  await page.goto(admin ? "/admin/login" : "/login");
  if (admin) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
    await page.waitForURL(/\/admin\/business-profiles$/);
  } else {
    await page.getByPlaceholder("Work email").fill(email);
    await page.getByPlaceholder("Password").fill(password);
    await page.getByRole("button", { name: "Login" }).click();
    await page.waitForURL(/business-ai-profile|get-started/);
  }
}

test("profile lifecycle from workspace creation through activation", async ({ browser }) => {
  const ownerContext = await browser.newContext();
  const owner = await ownerContext.newPage();
  await login(owner, "owner@crestline.local", "LocalOwner123!");
  await expect(owner).toHaveURL(/business-ai-profile/);

  await owner.locator("aside").locator('select[name="location_id"]').selectOption({ label: "Crestline Services Group - North Branch" });
  await owner.locator("aside").getByRole("button", { name: "Switch workspace" }).click();
  await expect(owner.getByText("No Business AI Profile yet")).toBeVisible();
  await owner.getByLabel("Business name").fill("Crestline North Branch");
  await owner.getByRole("button", { name: "Create Business AI Profile" }).click();
  await expect(owner.getByText("Business AI Profile created.", { exact: false })).toBeVisible();

  await owner.getByLabel("Primary business goal").fill("Respond quickly and route North Branch inquiries.");
  await owner.getByLabel("Customer greeting").fill("Thanks for contacting Crestline North Branch.");
  await owner.locator('textarea[name="hours"]').fill("Monday-Friday | 8:00 AM - 6:00 PM");
  await owner.locator('textarea[name="services"]').fill("Consultations | Initial consultation\nMaintenance | Scheduled maintenance");
  await owner.locator('textarea[name="service_areas"]').fill("North County");
  await owner.locator('textarea[name="faqs"]').fill("Do you offer same-day service? | Yes, when capacity permits.");
  await owner.locator('textarea[name="policies"]').fill("Cancellation | Give 24 hours notice");
  await owner.locator('textarea[name="staff_directory"]').fill("Nina Brooks | Manager | manager@crestline.local");
  await owner.locator('textarea[name="knowledge_sources"]').fill("North Branch website | website | https://crestline.example/north | primary | ready");
  await owner.locator('textarea[name="change_summary"]').fill("Initial North Branch profile");
  await owner.getByRole("button", { name: "Save draft" }).click();
  await expect(owner.getByText("Draft saved.")).toBeVisible();
  await owner.getByRole("button", { name: "Submit for review" }).click();
  await expect(owner.getByText("Profile submitted for platform review.", { exact: false })).toBeVisible();
  await expect(owner.getByText("Revision locked for review")).toBeVisible();

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await login(admin, "admin@bacc.local", "LocalAdmin123!", true);
  await admin.goto("/admin/business-profiles");
  await expect(admin.getByText("Crestline North Branch")).toBeVisible();
  const firstReviewHref = await admin.getByRole("link", { name: "Review", exact: true }).first().getAttribute("href");
  expect(firstReviewHref).toBeTruthy();
  await admin.goto(firstReviewHref!);
  await expect(admin.getByRole("heading", { name: "Review Decision" })).toBeVisible();
  await admin.getByRole("button", { name: "Reject with reason" }).click();
  await expect(admin.getByText("Rejection reason is required.")).toBeVisible();
  await admin.locator('textarea[name="rejection_reason"]').fill("Add the after-hours escalation path.");
  await admin.getByRole("button", { name: "Reject with reason" }).click();
  await expect(admin.getByText("Profile revision rejected", { exact: false })).toBeVisible();

  await owner.reload();
  await expect(owner.getByText("Add the after-hours escalation path.")).toBeVisible();
  await owner.getByRole("button", { name: /Create new draft/ }).click();
  await expect(owner.getByText("New draft created", { exact: false })).toBeVisible();
  await owner.locator('textarea[name="escalation_rules"]').fill("After-hours emergencies go to the on-call manager");
  await owner.locator('textarea[name="change_summary"]').fill("Added after-hours escalation path");
  await owner.getByRole("button", { name: "Submit for review" }).click();
  await expect(owner.getByText("Revision locked for review")).toBeVisible();

  await admin.goto("/admin/business-profiles");
  await expect(admin.getByText("Crestline North Branch")).toBeVisible();
  const secondReviewHref = await admin.getByRole("link", { name: "Review", exact: true }).first().getAttribute("href");
  expect(secondReviewHref).toBeTruthy();
  await admin.goto(secondReviewHref!);
  await expect(admin.getByRole("heading", { name: "Review Decision" })).toBeVisible();
  const reviewUrl = admin.url();
  await admin.getByRole("button", { name: "Approve revision" }).click();
  await expect(admin.getByText("Profile revision approved", { exact: false })).toBeVisible();
  await owner.goto("/activation");
  await expect(owner.getByText("activation pending", { exact: true })).toBeVisible();

  await admin.goto(reviewUrl);
  await admin.getByRole("button", { name: "Mark profile active" }).click();
  await expect(admin.getByText("Profile activated successfully.", { exact: false })).toBeVisible();
  await owner.reload();
  await expect(owner.getByText("live", { exact: true })).toBeVisible();
  await expect(owner.getByText("Location active")).toBeVisible();

  await ownerContext.close();
  await adminContext.close();
});
