import { expect, test } from "@playwright/test";

test("homepage follows the locked editorial layout without desktop overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto("/");

  const approvedLogo = page.locator('[data-brand-asset="caprilinks-horizontal-lockup-v1"]');
  await expect(approvedLogo).toHaveCount(1);
  await expect(approvedLogo.locator("img")).toHaveAttribute("src", "/brand/caprilinks-horizontal-lockup-v1.png");
  const logoGeometry = await approvedLogo.locator("img").evaluate((image: HTMLImageElement) => {
    const imageBox = image.getBoundingClientRect();
    const parentBox = image.parentElement!.getBoundingClientRect();
    return {
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      renderedWidth: imageBox.width,
      renderedHeight: imageBox.height,
      complete: image.complete,
      clipped: imageBox.left < parentBox.left || imageBox.right > parentBox.right || imageBox.top < parentBox.top || imageBox.bottom > parentBox.bottom
    };
  });
  expect(logoGeometry).toMatchObject({ naturalWidth: 626, naturalHeight: 220, complete: true, clipped: false });
  expect(logoGeometry.renderedWidth).toBeLessThanOrEqual(626);
  expect(logoGeometry.renderedWidth / logoGeometry.renderedHeight).toBeCloseTo(626 / 220, 2);
  await expect(approvedLogo.locator("svg")).toHaveCount(0);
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

  const mobileLogo = page.locator('[data-brand-asset="caprilinks-horizontal-lockup-v1"] img');
  await expect(mobileLogo).toBeVisible();
  const mobileLogoBox = await mobileLogo.boundingBox();
  expect(mobileLogoBox).not.toBeNull();
  expect(mobileLogoBox!.width / mobileLogoBox!.height).toBeCloseTo(626 / 220, 2);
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
