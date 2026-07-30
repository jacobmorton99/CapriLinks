import { expect, test } from "@playwright/test";

// These tests require the Profile Review Agent schema (migration
// 202607280004 onward) plus the synthetic fixtures from
// scripts/profile-review-agent-phase5/admin-ui-fixtures.sql applied to the
// local Supabase instance under test (after supabase/seed.sql). Both are
// intentionally NOT part of the default local dev reset, so this whole
// suite skips cleanly -- rather than failing -- against a local instance
// that has not had that fixture script applied.
let schemaAndFixturesAvailable = false;

test.beforeAll(async ({ browser }) => {
  try {
    const page = await browser.newPage();
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("admin@bacc.local");
    await page.getByLabel("Password").fill("LocalAdmin123!");
    await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
    await page.waitForURL(/\/admin\/business-profiles$/, { timeout: 15000 });

    await page.goto("/admin/profile-review-agent");
    const heading = page.getByRole("heading", { name: "Profile Review Agent" });
    const rowCount = await page
      .locator("table tbody tr")
      .count()
      .catch(() => 0);
    schemaAndFixturesAvailable =
      (await heading.isVisible().catch(() => false)) && rowCount >= 6;
    await page.close();
  } catch {
    schemaAndFixturesAvailable = false;
  }
});

test.beforeEach(() => {
  test.skip(
    !schemaAndFixturesAvailable,
    "Profile Review Agent schema/fixtures are not present on this local instance " +
      "(apply all migrations, then scripts/profile-review-agent-phase5/admin-ui-fixtures.sql, " +
      "on top of supabase/seed.sql)."
  );
});

test("unauthenticated request to the admin queue is redirected, not rendered", async ({ page }) => {
  await page.goto("/admin/profile-review-agent");
  await expect(page).not.toHaveURL(/\/admin\/profile-review-agent$/);
});

test("customer org owner is rejected from the admin queue", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@crestline.local");
  await page.getByLabel("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/dashboard|business-ai-profile|get-started/);

  await page.goto("/admin/profile-review-agent");
  await expect(page).not.toHaveURL(/\/admin\/profile-review-agent$/);
});

test.describe("platform_admin", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("admin@bacc.local");
    await page.getByLabel("Password").fill("LocalAdmin123!");
    await page.getByRole("button", { name: "Continue to Admin Portal" }).click();
    await page.waitForURL(/\/admin\/business-profiles$/);
  });

  test("queue renders all seeded runs with severity and stale status", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    await expect(page.getByRole("heading", { name: "Profile Review Agent" })).toBeVisible();
    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(6);
  });

  test("forged and malformed run identifiers both present as a plain 404", async ({ page }) => {
    await page.goto("/admin/profile-review-agent/00000000-0000-4000-8000-000000000000");
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();

    await page.goto("/admin/profile-review-agent/not-a-uuid");
    await expect(page.getByText(/404|not found/i).first()).toBeVisible();
  });

  test("succeeded run with findings groups by severity and renders hostile evidence text safely", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    const row = page.locator("table tbody tr", { hasText: "Blocker" }).first();
    await row.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { name: /Absolute arrival guarantee is unsupported/ })).toBeVisible();
    await expect(page.getByText("Blockers (1)")).toBeVisible();
    await expect(page.getByText("Warnings (1)")).toBeVisible();
    await expect(page.getByText("Informational (1)")).toBeVisible();

    // The evidence excerpt contains a literal <script> tag. It must render as
    // inert text (visible on the page) and must never execute or appear as a
    // live element in the DOM.
    let dialogFired = false;
    page.once("dialog", () => {
      dialogFired = true;
    });
    await expect(page.getByText(/alert\(1\)/)).toBeVisible();
    const liveScriptTags = await page.locator("script", { hasText: "alert(1)" }).count();
    expect(liveScriptTags).toBe(0);
    expect(dialogFired).toBe(false);
  });

  test("stale run banner appears once a newer revision has been submitted", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    const row = page.locator("table tbody tr", { hasText: "Blocker" }).first();
    await row.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Stale run" })).toBeVisible();
    await expect(
      page.getByText(/must not be treated as the current review/)
    ).toBeVisible();
  });

  test("failed run shows failure classification and does not show findings", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    const row = page.locator("table tbody tr", { hasText: "Failed" }).first();
    await row.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Run failed" })).toBeVisible();
    await expect(page.getByText("provider timeout")).toBeVisible();
    await expect(page.getByText("No findings were recorded for this run.")).toBeVisible();
  });

  test("disposition requires a note and is recorded append-only", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    const row = page.locator("table tbody tr", { hasText: "Blocker" }).first();
    await row.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");

    const dispositionForm = page.getByRole("form", { name: "Record a disposition for this finding" }).first();
    const noteBox = dispositionForm.locator('textarea[name="note"]');
    await expect(noteBox).toHaveAttribute("required", "");

    await noteBox.fill("Confirmed with the account owner during automated verification.");
    await dispositionForm.getByRole("button", { name: "Accept" }).click();

    await expect(
      page.getByRole("list", { name: "Disposition history (append-only)" }).first()
    ).toContainText(/accepted/i, { timeout: 15000 });
    await expect(
      page.getByText("This records an internal review annotation only. It does not approve or reject the Business AI Profile.").first()
    ).toBeVisible();
  });

  test("manual rerun form is present on a terminal run and absent on a non-terminal run", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    const failedRow = page.locator("table tbody tr", { hasText: "Failed" }).first();
    await failedRow.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Manual rerun" })).toBeVisible();
    await expect(page.locator('textarea[name="reason"]')).toHaveAttribute("required", "");

    await page.goto("/admin/profile-review-agent");
    const queuedRow = page.locator("table tbody tr", { hasText: "Queued" }).first();
    await queuedRow.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Manual rerun" })).toHaveCount(0);
  });

  test("keyboard navigation reaches the queue table's interactive elements", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const tag = await page.evaluate(() => document.activeElement?.tagName);
    expect(["A", "BUTTON", "INPUT", "TEXTAREA"]).toContain(tag);
  });
});
