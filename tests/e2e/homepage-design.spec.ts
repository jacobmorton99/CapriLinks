import { expect, test } from "@playwright/test";

test("homepage follows the locked editorial layout without desktop overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: /AI Workers built around how your business runs/i })).toBeVisible();
  await expect(page.locator('#solutions a[href^="/solutions"]')).toHaveCount(4);
  await expect(page.locator("#deployment article")).toHaveCount(3);
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/#profile$/);
  await expect(page.locator("#profile")).toBeInViewport();

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    headerTop: document.querySelector("header")?.getBoundingClientRect().top
  }));
  expect(layout.scrollWidth).toBe(layout.viewportWidth);
  expect(layout.headerTop).toBe(0);
});

test("homepage mobile navigation and stacked cards remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await page.getByLabel("Open navigation menu").click();
  const menu = page.getByRole("navigation", { name: "Primary mobile" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "Plans" }).click();
  await expect(page).toHaveURL(/#deployment$/);
  await expect(page.locator("#deployment")).toBeInViewport();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);
});
