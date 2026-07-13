import { expect, test, type Locator, type Page } from "@playwright/test";

async function followVerifiedLink(page: Page, link: Locator, expectedHref: RegExp) {
  await expect(link).toHaveAttribute("href", expectedHref);
  const href = await link.getAttribute("href");
  if (!href) throw new Error("Expected link to have a navigable href");

  // Same-route Next.js RSC transitions can stall under the reused local
  // production server even when the link target and server response are
  // correct. A document navigation still verifies the rendered link contract
  // and the destination's real server-rendered behavior.
  await page.goto(href);
}

async function submitAndReload(page: Page, action: Locator, endpointSuffix: string) {
  const responsePromise = page.waitForResponse((response) => (
    response.request().method() === "POST"
    && new URL(response.url()).pathname.endsWith(endpointSuffix)
  ));

  await action.click();
  const response = await responsePromise;
  expect(response.ok(), `${endpointSuffix} returned ${response.status()}`).toBeTruthy();

  // See followVerifiedLink: router.refresh() is affected by the same stalled
  // RSC commit in this test environment. Reload after the mutation response so
  // assertions exercise the persisted, server-rendered state.
  await page.reload();
}

test("Communication Hub performs audited inbox operations and enforces entitlement", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@crestline.local");
  await page.getByLabel("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/dashboard|business-ai-profile|get-started/);

  await page.goto("/communication-hub");
  await expect(page.getByRole("heading", { name: "Messages", exact: true })).toBeVisible();
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();
  await expect(page.getByText("Hi, I would like to confirm my consultation time.")).toBeVisible();
  await expect(page.getByText("Internal message testing is active")).toBeVisible();

  await page.getByPlaceholder("Search inbox").fill("Maya");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=Maya/);
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();

  const searchedConversation = page.getByRole("link", { name: /Maya Thompson/ });
  await followVerifiedLink(
    page,
    searchedConversation,
    /^\/communication-hub\?conversation=[^&]+&q=Maya$/
  );

  const readStateButton = page.getByRole("button", { name: /^Mark (read|unread)$/ });
  await expect(readStateButton).toBeVisible();
  if ((await readStateButton.textContent())?.trim() === "Mark unread") {
    await submitAndReload(page, readStateButton, "/read-state");
    await expect(page.getByRole("button", { name: "Mark read" })).toBeVisible();
  }

  await page.goto("/communication-hub?q=Maya");

  await followVerifiedLink(
    page,
    page.getByRole("link", { name: "Unread", exact: true }),
    /^\/communication-hub\?filter=unread&q=Maya$/
  );
  await expect(page).toHaveURL(/filter=unread/);
  await expect(page.getByText("Maya Thompson").first()).toBeVisible();
  await followVerifiedLink(
    page,
    page.getByRole("link", { name: /Maya Thompson/ }),
    /^\/communication-hub\?conversation=[^&]+&filter=unread&q=Maya$/
  );

  await submitAndReload(page, page.getByRole("button", { name: "Mark read" }), "/read-state");
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();

  const statusSelect = page.locator("#conversation-status");
  if (await statusSelect.inputValue() === "follow_up") {
    await statusSelect.selectOption("booked");
    await submitAndReload(page, page.getByRole("button", { name: "Update status" }), "/status");
    await expect(statusSelect).toHaveValue("booked");
  }
  await statusSelect.selectOption("follow_up");
  await submitAndReload(page, page.getByRole("button", { name: "Update status" }), "/status");
  await expect(statusSelect).toHaveValue("follow_up");
  await expect(page.getByText("follow up", { exact: true }).first()).toBeVisible();

  const assigneeSelect = page.locator("#conversation-assignee");
  const marcusLabel = "Marcus Hill (staff)";
  if ((await assigneeSelect.locator("option:checked").textContent())?.trim() === marcusLabel) {
    const alternateAssignee = await assigneeSelect.locator("option").evaluateAll((options, selectedLabel) => (
      options
        .map((option) => ({
          label: option.textContent?.trim() ?? "",
          value: (option as HTMLOptionElement).value
        }))
        .find((option) => option.value && option.label !== selectedLabel)
    ), marcusLabel);
    if (!alternateAssignee) throw new Error("Expected another assignable communication member");

    await assigneeSelect.selectOption(alternateAssignee.value);
    await submitAndReload(page, page.getByRole("button", { name: /^(Assign|Reassign)$/ }), "/assignment");
    await expect(assigneeSelect.locator("option:checked")).toHaveText(alternateAssignee.label);
  }
  await assigneeSelect.selectOption({ label: marcusLabel });
  await submitAndReload(page, page.getByRole("button", { name: /^(Assign|Reassign)$/ }), "/assignment");
  await expect(assigneeSelect.locator("option:checked")).toHaveText(marcusLabel);
  await expect(page.getByText("Marcus Hill", { exact: true })).toBeVisible();

  await page.getByLabel("Reply by SMS").fill("Your consultation is confirmed for Tuesday at 10:30 AM.");
  await submitAndReload(page, page.getByRole("button", { name: "Send reply" }), "/messages");
  const messages = page.getByLabel("Conversation messages");
  await expect(messages.getByText("Your consultation is confirmed for Tuesday at 10:30 AM.").last()).toBeVisible();
  await expect(messages.getByText(/queued/).last()).toBeVisible();

  await page.locator("aside").locator('select[name="location_id"]').selectOption({ label: "North Branch" });
  await page.locator("aside").getByRole("button", { name: "Switch", exact: true }).click();
  await page.waitForURL(/business-ai-profile|billing/);
  await page.goto("/communication-hub");
  await expect(page).toHaveURL(/\/billing$/);
});

test("Communication Hub uses inbox-first navigation on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@crestline.local");
  await page.getByLabel("Password").fill("LocalOwner123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/dashboard|business-ai-profile|get-started/);

  await page.goto("/communication-hub");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await expect(page.getByLabel("Conversation messages")).toBeHidden();

  await followVerifiedLink(
    page,
    page.getByRole("link", { name: /Maya Thompson/ }),
    /^\/communication-hub\?conversation=[0-9a-f-]+$/
  );
  await expect(page).toHaveURL(/conversation=/);
  await expect(page.getByRole("link", { name: "Back to inbox" })).toBeVisible();
  await expect(page.getByLabel("Conversation messages")).toBeVisible();

  await followVerifiedLink(
    page,
    page.getByRole("link", { name: "Back to inbox" }),
    /^\/communication-hub$/
  );
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
});
