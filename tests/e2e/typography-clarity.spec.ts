import { expect, test } from "@playwright/test";

const publicRoutes = ["/", "/pricing", "/packages", "/signup", "/login"];
const visualBaseUrl = process.env.CAPRILINKS_VISUAL_BASE_URL ?? "";

test("public and authentication surfaces render with the loaded CapriLinks Inter variable", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 900 });

  for (const route of publicRoutes) {
    await page.goto(`${visualBaseUrl}${route}`);

    const typography = await page.evaluate(async () => {
      await document.fonts.ready;
      const control = document.querySelector("button,input,select,textarea");
      const legacySerif = document.querySelector(".font-serif");

      return {
        interLoaded: document.fonts.check("16px Inter"),
        variable: getComputedStyle(document.documentElement).getPropertyValue("--font-caprilinks").trim(),
        bodyFamily: getComputedStyle(document.body).fontFamily,
        controlFamily: control ? getComputedStyle(control).fontFamily : null,
        legacySerifFamily: legacySerif ? getComputedStyle(legacySerif).fontFamily : null,
        viewportWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth
      };
    });

    expect(typography.interLoaded, `${route} should have Inter ready`).toBe(true);
    expect(typography.variable).toContain("Inter");
    expect(typography.bodyFamily).toContain("Inter");
    if (typography.controlFamily) expect(typography.controlFamily).toContain("Inter");
    if (typography.legacySerifFamily) expect(typography.legacySerifFamily).toContain("Inter");
    expect(typography.scrollWidth).toBe(typography.viewportWidth);
  }
});

test("homepage keeps its approved mobile width after Inter loads", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${visualBaseUrl}/`);
  await page.evaluate(() => document.fonts.ready);

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));

  expect(layout.scrollWidth).toBe(layout.viewportWidth);
});
