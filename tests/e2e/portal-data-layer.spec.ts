import { expect, test } from "@playwright/test";

test("customer portal read surfaces use persisted workspace data", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("Work email").fill("owner@crestline.local");
  await page.getByPlaceholder("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL(/business-ai-profile|get-started/);

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Crestline Services Group").first()).toBeVisible();
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();

  await page.goto("/leads");
  await expect(page.getByRole("heading", { name: "Leads", exact: true })).toBeVisible();
  await expect(page.getByText("Maya Thompson")).toBeVisible();

  await page.goto("/tasks");
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
  await expect(page.getByText("Prepare consultation intake notes")).toBeVisible();

  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No notifications" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Accessible Locations" })).toBeVisible();

  await page.goto("/communication-hub?conversation=00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { name: "Conversation not found" })).toBeVisible();
});
