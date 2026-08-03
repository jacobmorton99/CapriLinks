import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// Profile Review Agent Phase 5 follow-up backlog item 1
// (docs/architecture/profile-review-agent/phase-5-followup-backlog-2026-07-30.md):
// the full automated accessibility audit that Phase 5's completion packet
// explicitly scoped out as a smoke check only. WCAG 2.0/2.1 A and AA rules,
// matching this file's existing schema/fixture skip-guard so it degrades the
// same way against an unmigrated local instance.
//
// Two pre-existing, shared color-contrast issues are documented, accepted
// exceptions -- not fixed here -- because they live in code this audit does
// not own and fixing them would ripple far beyond the Profile Review Agent
// admin UI (see docs/known-issues.md for the full writeup):
//   1. components/admin-shell.tsx's sidebar text (the "Internal console"
//      caption and the nav group headers) -- shared by every admin page.
//   2. components/ui/badge.tsx's "destructive" variant (text-destructive),
//      used for every "failed"/"cancelled" status pill across the whole app,
//      not just this surface.
// Any OTHER serious/critical violation still fails the test.
const ACCEPTED_VIOLATION_HTML_PATTERNS = [
  /text-\[#716d66\]/,
  /text-\[#3d362e\]/,
  /text-destructive\b/
];

async function assertNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = results.violations
    .map((violation) => ({
      ...violation,
      nodes: violation.nodes.filter(
        (node) =>
          !ACCEPTED_VIOLATION_HTML_PATTERNS.some((pattern) => pattern.test(node.html))
      )
    }))
    .filter(
      (violation) =>
        (violation.impact === "critical" || violation.impact === "serious") &&
        violation.nodes.length > 0
    );
  expect(
    serious,
    `${label}: ${JSON.stringify(serious, null, 2)}`
  ).toEqual([]);
}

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

  test("queue page has no serious or critical accessibility violations", async ({ page }) => {
    await page.goto("/admin/profile-review-agent");
    await page.waitForLoadState("networkidle");
    await assertNoSeriousViolations(page, "queue page");
  });

  test("run-detail pages have no serious or critical accessibility violations, across every seeded run state", async ({ page }) => {
    // Covers queued (no rerun form) and running (no rerun form, no findings) --
    // the two non-terminal states.
    for (const status of ["Queued", "Running"]) {
      await page.goto("/admin/profile-review-agent");
      const row = page.locator("table tbody tr", { hasText: status }).first();
      await row.getByRole("link", { name: "Open" }).click();
      await page.waitForLoadState("networkidle");
      await assertNoSeriousViolations(page, `${status} run detail`);
    }

    // Cancelled and failed -- both terminal, both show the failure card and
    // the manual-rerun form, neither has findings.
    for (const status of ["Cancelled", "Failed"]) {
      await page.goto("/admin/profile-review-agent");
      const row = page.locator("table tbody tr", { hasText: status }).first();
      await row.getByRole("link", { name: "Open" }).click();
      await page.waitForLoadState("networkidle");
      await assertNoSeriousViolations(page, `${status} run detail`);
    }

    // Succeeded, no findings (the latest revision, "None" severity) -- terminal,
    // rerun form present, no findings/disposition forms.
    await page.goto("/admin/profile-review-agent");
    const passRow = page.locator("table tbody tr", { hasText: "None" }).first();
    await passRow.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await assertNoSeriousViolations(page, "succeeded (no findings) run detail");

    // Succeeded with findings across all three severities -- terminal, rerun
    // form present, blocker/warning/informational finding cards each with
    // their own disposition form, before any disposition has been recorded.
    await page.goto("/admin/profile-review-agent");
    const blockerRow = page.locator("table tbody tr", { hasText: "Blocker" }).first();
    await blockerRow.getByRole("link", { name: "Open" }).click();
    await page.waitForLoadState("networkidle");
    await assertNoSeriousViolations(page, "succeeded-with-findings run detail (pre-disposition)");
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

    await assertNoSeriousViolations(
      page,
      "succeeded-with-findings run detail (post-disposition, history populated)"
    );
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
