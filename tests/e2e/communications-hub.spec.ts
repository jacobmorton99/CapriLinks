import { expect, test } from "@playwright/test";

test("Communication Hub performs audited inbox operations and enforces entitlement", async ({ page }) => {
  await page.goto("/login");
  await page.getByPlaceholder("Work email").fill("owner@crestline.local");
  await page.getByPlaceholder("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL(/business-ai-profile|get-started/);

  await page.goto("/communication-hub");
  await expect(page.getByRole("heading", { name: "Communication Hub" })).toBeVisible();
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();
  await expect(page.getByText("Hi, I would like to confirm my consultation time.")).toBeVisible();
  await expect(page.getByText("Internal SMS test mode")).toBeVisible();

  await page.getByPlaceholder("Search inbox").fill("Maya");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=Maya/);
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();

  await page.getByRole("link", { name: "Unread", exact: true }).click();
  await expect(page).toHaveURL(/filter=unread/);
  await page.getByText("Maya Thompson").first().click();

  await page.getByRole("button", { name: "Mark read" }).click();
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();

  await page.locator("#conversation-status").selectOption("follow_up");
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText("follow up", { exact: true }).first()).toBeVisible();

  await page.locator("#conversation-assignee").selectOption({ label: "Marcus Hill (staff)" });
  await page.getByRole("button", { name: "Assign" }).click();
  await expect(page.getByText("Marcus Hill", { exact: true })).toBeVisible();

  await page.getByLabel("Reply by SMS").fill("Your consultation is confirmed for Tuesday at 10:30 AM.");
  await page.getByRole("button", { name: "Send reply" }).click();
  const messages = page.getByLabel("Conversation messages");
  await expect(messages.getByText("Your consultation is confirmed for Tuesday at 10:30 AM.").last()).toBeVisible();
  await expect(messages.getByText(/queued/).last()).toBeVisible();

  await page.locator("aside").locator('select[name="location_id"]').selectOption({ label: "Crestline Services Group - North Branch" });
  await page.locator("aside").getByRole("button", { name: "Switch workspace" }).click();
  await page.waitForURL(/business-ai-profile/);
  await page.goto("/communication-hub");
  await expect(page.getByRole("heading", { name: "Communication Hub unavailable" })).toBeVisible();
  await expect(page.getByText("403 - Not entitled")).toBeVisible();
});

test("Communication Hub uses inbox-first navigation on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByPlaceholder("Work email").fill("owner@crestline.local");
  await page.getByPlaceholder("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL(/business-ai-profile|get-started/);

  await page.goto("/communication-hub");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await expect(page.getByLabel("Conversation messages")).toBeHidden();

  await page.getByText("Maya Thompson").first().click();
  await expect(page.getByRole("link", { name: "Back to inbox" })).toBeVisible();
  await expect(page.getByLabel("Conversation messages")).toBeVisible();

  await page.getByRole("link", { name: "Back to inbox" }).click();
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
});
