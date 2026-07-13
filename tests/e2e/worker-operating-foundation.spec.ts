import { expect, test } from "@playwright/test";

test("admin can inspect the Worker Registry and Call Intake Role Lab", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("admin@bacc.local");
  await page.getByLabel("Password").fill("LocalAdmin123!");
  await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
  await page.waitForURL(/\/admin\/business-profiles$/);

  await page.goto("/admin/workers");
  await expect(page.getByRole("heading", { name: "AI Worker Registry" })).toBeVisible();
  await expect(page.getByText("Call Intake Specialist").first()).toBeVisible();
  await expect(page.getByText("Ready For Testing").first()).toBeVisible();
  await expect(page.getByText("Customer Response Specialist").first()).toBeVisible();

  await page.goto("/admin/role-lab");
  await expect(page.getByRole("heading", { name: "Role Lab" })).toBeVisible();
  await expect(page.getByText("Synthetic success never counts as live-provider completion.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Run scenario" })).toBeVisible();
});

test("customer sees only the current package's Worker catalog without engineering details", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@crestline.local");
  await page.getByLabel("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/dashboard|business-ai-profile|get-started/);

  await page.goto("/my-ai-workers");
  await expect(page.getByRole("heading", { name: "My AI Workers" })).toBeVisible();
  await expect(page.getByText("AI Receptionist").first()).toBeVisible();
  await expect(page.getByText("Call Intake Specialist")).toHaveCount(0);
  await expect(page.getByText(/gpt-4|provider id|prompt version/i)).toHaveCount(0);
});
