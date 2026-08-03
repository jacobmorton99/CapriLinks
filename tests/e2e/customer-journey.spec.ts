import { expect, test } from "@playwright/test";

test("selected package moves through review, business-context experience, fit, and account creation", async ({
  page
}) => {
  await page.setViewportSize({ width: 1365, height: 900 });
  await page.goto("/setup?plan=pro");

  await expect(page.getByRole("heading", { level: 1, name: "Pro", exact: true })).toBeVisible();
  await expect(page.getByText("Included AI Workers", { exact: true })).toBeVisible();
  await expect(page.getByText("Included usage", { exact: true })).toBeVisible();
  await expect(page.getByText("Main limitations", { exact: true })).toBeVisible();
  await expect(page.getByText("Per-location rule", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start Live Experience" }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "See Pro handle a request in your business context."
    })
  ).toBeVisible();

  await page.getByLabel("Business name").fill("Northstar HVAC");
  await page.getByLabel("Industry").selectOption("hvac");
  await page.getByLabel("City or service area").fill("Tacoma, WA");
  await page.getByLabel("Location being reviewed").fill("Tacoma Main");
  await page.getByLabel("Number of locations").selectOption("2-5");
  await page.getByLabel("Primary customer channel").selectOption("phone");
  await page.getByLabel("Current phone environment").selectOption("cloud-phone");

  await page.getByRole("button", { name: "Run Live Experience" }).click();
  await expect(page.getByText("Northstar HVAC", { exact: true })).toBeVisible();
  await expect(page.getByText("Pro interactive preview", { exact: true })).toBeVisible();
  await expect(page.getByText("Human control remains visible", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Confirm Business Fit" }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Pro is a fit for Tacoma Main."
    })
  ).toBeVisible();
  for (const label of [
    "Industry eligibility",
    "Supported channels",
    "Required systems",
    "Location count",
    "Package suitability"
  ]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }

  await page.getByRole("link", { name: "Create Your Account" }).click();
  await expect(page).toHaveURL(/\/signup\?plan=pro$/);
  await expect(page.getByLabel("Business name")).toHaveValue("Northstar HVAC");
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Phone")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("Enterprise is reviewed and experienced before its assisted fit path", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/setup?plan=enterprise");

  await expect(page.getByRole("heading", { level: 1, name: "Enterprise", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start Live Experience" }).click();
  await page.getByLabel("Business name").fill("Harbor Property Group");
  await page.getByLabel("Industry").selectOption("restoration");
  await page.getByLabel("City or service area").fill("Seattle, WA");
  await page.getByLabel("Location being reviewed").fill("Harbor North");
  await page.getByRole("button", { name: "Run Live Experience" }).click();
  await page.getByRole("button", { name: "Confirm Business Fit" }).click();

  const fitReview = page.getByRole("link", { name: "Request a Fit Review" });
  await expect(fitReview).toHaveAttribute(
    "href",
    "/contact?interest=enterprise&path=business-fit"
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    )
  ).toBe(false);
});
