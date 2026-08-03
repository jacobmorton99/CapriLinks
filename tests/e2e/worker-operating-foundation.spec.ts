import { expect, test } from "@playwright/test";

test("admin can inspect the Worker Registry and Call Intake Role Lab", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("admin@bacc.local");
  await page.getByLabel("Password").fill("LocalAdmin123!");
  await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
  await page.waitForURL(/\/admin\/business-profiles$/);

  await page.goto("/admin/workers");
  await expect(page.getByRole("heading", { name: "AI Worker Registry" })).toBeVisible();
  await expect(page.locator('a[aria-current="page"]')).toHaveAttribute("href", "/admin/workers");
  await expect(page.locator(".page-shell")).toHaveCSS("max-width", "1464px");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.locator("thead th").first()).toHaveCSS("color", "rgb(216, 177, 93)");
  await expect(page.getByText("Call Intake Specialist").first()).toBeVisible();
  await expect(page.getByText("Built, not yet proven live").first()).toBeVisible();
  await expect(page.getByText("Customer Response Coordinator").first()).toBeVisible();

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
  await expect(page.locator('a[aria-current="page"]')).toHaveAttribute("href", "/my-ai-workers");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.getByText("AI Receptionist").first()).toBeVisible();
  await expect(page.getByText("Call Intake Specialist")).toHaveCount(0);
  await expect(page.getByText(/gpt-4|provider id|prompt version/i)).toHaveCount(0);
  await expect(page.getByText(/not started|runtime implementation|unimplemented/i)).toHaveCount(0);

  // The rest of the selected Standard roster stays visible and renders honestly
  // with an availability badge instead of pretending to be operational.
  await expect(page.getByText("AI Customer Care Representative")).toBeVisible();
  await expect(page.getByText("Planned — not yet available").first()).toBeVisible();

  const firstWorkerTitleWidth = await page.locator(".page-shell-body h3").first().evaluate(
    (element) => element.getBoundingClientRect().width
  );
  expect(firstWorkerTitleWidth).toBeGreaterThan(180);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
  ).toBe(false);
});
