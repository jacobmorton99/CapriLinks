import { expect, test } from "@playwright/test";

const publicNavigation = [
  ["Home", "/"],
  ["AI Workers", "/solutions"],
  ["How it works", "/how-it-works"],
  ["Industries", "/industries"],
  ["Pricing", "/pricing"],
  ["Resources", "/resources"],
  ["Contact", "/contact"]
] as const;

test("homepage leads with a compact header wordmark and centered primary-lockup opening", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 900 });
  await page.goto("/");

  const approvedLogos = page.locator('[data-brand-asset="caprilinks-horizontal-lockup-v1"]');
  await expect(approvedLogos).toHaveCount(1);
  const approvedSymbol = page.locator("header").locator('[data-brand-asset="caprilinks-symbol-official"]');
  await expect(approvedSymbol).toHaveAttribute("src", "/brand/caprilinks-symbol-official.png");
  const logoGeometry = await approvedSymbol.evaluate((image: HTMLImageElement) => {
    const imageBox = image.getBoundingClientRect();
    return {
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      renderedWidth: imageBox.width,
      renderedHeight: imageBox.height,
      complete: image.complete
    };
  });
  expect(logoGeometry).toMatchObject({ naturalWidth: 184, naturalHeight: 199, complete: true });
  expect(logoGeometry.renderedWidth).toBeLessThanOrEqual(48);
  expect(logoGeometry.renderedWidth / logoGeometry.renderedHeight).toBeCloseTo(184 / 199, 2);
  await expect(page.locator("header").getByRole("link", { name: "CapriLinks home" }).locator("svg")).toHaveCount(0);
  await expect(page.getByTestId("homepage-header-wordmark")).toBeVisible();
  await expect(page.getByTestId("homepage-header-wordmark")).toHaveText("CapriLinks");

  const wordmark = page.getByTestId("homepage-wordmark-lockup");
  const heroHeading = page.getByRole("heading", {
    level: 1,
    name: /Your virtual front office, built around your business/i
  });
  await expect(wordmark).toContainText("CAPRI");
  await expect(wordmark).toContainText("LINKS");
  await expect(wordmark).toContainText("Connections That Elevate");
  await expect(page.getByText("Managed AI front office for home-service businesses", { exact: true })).toHaveCount(0);
  await expect(heroHeading).toBeVisible();
  const productDefinition = page.getByTestId("homepage-product-definition");
  await expect(productDefinition).toContainText(/answers customers/i);
  await expect(productDefinition).toContainText(/supports approved scheduling/i);
  await expect(productDefinition).toContainText(/without taking control away from you/i);
  await expect(page.locator("main")).not.toContainText(/home-service businesses/i);
  await expect(page.locator("main")).toContainText(/businesses that serve customers/i);
  await expect(page.getByLabel("AI Worker customer request experience")).toHaveCount(0);

  const openingOrder = await Promise.all([
    wordmark.boundingBox(),
    heroHeading.boundingBox(),
    productDefinition.boundingBox(),
    page.locator("main").getByRole("link", { name: "See Your AI Front Office in Action", exact: true }).first().boundingBox()
  ]);
  expect(openingOrder.every(Boolean)).toBe(true);
  expect(openingOrder[0]!.y).toBeLessThan(openingOrder[1]!.y);
  expect(openingOrder[1]!.y).toBeLessThan(openingOrder[2]!.y);
  expect(openingOrder[2]!.y).toBeLessThan(openingOrder[3]!.y);

  const typeScale = await page.evaluate(() => ({
    hero: Number.parseFloat(getComputedStyle(document.querySelector("h1")!).fontSize),
    section: Number.parseFloat(getComputedStyle(document.querySelector("#profile h2")!).fontSize),
    finalCta: Number.parseFloat(getComputedStyle(document.querySelector("#contact h2")!).fontSize)
  }));
  expect(typeScale.hero).toBeLessThanOrEqual(96);
  expect(typeScale.section).toBeLessThanOrEqual(60);
  expect(typeScale.finalCta).toBeLessThanOrEqual(72);
  await expect(page.locator("main [aria-label='Key buying facts'] > div")).toHaveCount(3);
  await expect(page.locator("#deployment article")).toHaveCount(3);
  await expect(page.locator("#journey li")).toHaveCount(7);
  await expect(page.locator("#deployment")).toContainText("$599");
  await expect(page.locator("#deployment")).toContainText("$299 setup");
  await expect(page.locator("#deployment")).toContainText("Each location has one Business AI Profile");
  await expect(page.locator('main a[href^="#"], footer a[href^="#"]')).toHaveCount(0);

  const primaryNavigation = page.getByRole("navigation", { name: "Primary" });
  for (const [label, href] of publicNavigation) {
    await expect(primaryNavigation.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
  }
  await expect(page.locator("header").getByRole("link", { name: "Compare Packages" })).toHaveAttribute(
    "href",
    "/packages"
  );

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    headerTop: document.querySelector("header")?.getBoundingClientRect().top
  }));
  expect(layout.scrollWidth).toBe(layout.viewportWidth);
  expect(layout.headerTop).toBe(0);

  await primaryNavigation.getByRole("link", { name: "How it works", exact: true }).click();
  await expect(page).toHaveURL(/\/how-it-works$/);
});

test("homepage mobile opening stays ordered, legible, and free of horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const mobileLogo = page.locator("header").locator('[data-brand-asset="caprilinks-symbol-official"]');
  await expect(mobileLogo).toBeVisible();
  const mobileLogoGeometry = await mobileLogo.evaluate((image: HTMLImageElement) => ({
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    width: image.getBoundingClientRect().width
  }));
  expect(mobileLogoGeometry).toMatchObject({ naturalWidth: 184, naturalHeight: 199 });
  expect(mobileLogoGeometry.width).toBeLessThanOrEqual(44);
  await expect(page.getByTestId("homepage-header-wordmark")).toBeHidden();
  const mobileTypeScale = await page.evaluate(() => ({
    hero: Number.parseFloat(getComputedStyle(document.querySelector("h1")!).fontSize),
    section: Number.parseFloat(getComputedStyle(document.querySelector("#profile h2")!).fontSize),
    finalCta: Number.parseFloat(getComputedStyle(document.querySelector("#contact h2")!).fontSize)
  }));
  expect(mobileTypeScale.hero).toBeLessThanOrEqual(52);
  expect(mobileTypeScale.section).toBeLessThanOrEqual(40);
  expect(mobileTypeScale.finalCta).toBeLessThanOrEqual(44);

  const mobileProductDefinition = page.getByTestId("homepage-product-definition");
  await expect(mobileProductDefinition).toContainText(/answers customers/i);
  await expect(mobileProductDefinition).toContainText(/keeps your team informed/i);
  const heroCta = page.locator("main").getByRole("link", { name: "See Your AI Front Office in Action", exact: true }).first();
  await expect(heroCta).toBeVisible();
  const mobileOpeningOrder = await Promise.all([
    page.getByTestId("homepage-wordmark-lockup").boundingBox(),
    page.getByRole("heading", { level: 1 }).first().boundingBox(),
    mobileProductDefinition.boundingBox(),
    heroCta.boundingBox()
  ]);
  expect(mobileOpeningOrder.every(Boolean)).toBe(true);
  expect(mobileOpeningOrder[0]!.y).toBeLessThan(mobileOpeningOrder[1]!.y);
  expect(mobileOpeningOrder[1]!.y).toBeLessThan(mobileOpeningOrder[2]!.y);
  expect(mobileOpeningOrder[2]!.y).toBeLessThan(mobileOpeningOrder[3]!.y);

  await page.getByLabel("Open navigation menu").click();
  const menu = page.getByRole("navigation", { name: "Primary mobile" });
  await expect(menu).toBeVisible();
  for (const [label, href] of publicNavigation) {
    await expect(menu.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
  }
  await expect(menu.getByRole("link", { name: "Compare Packages", exact: true })).toHaveAttribute(
    "href",
    "/packages"
  );

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);

  await menu.getByRole("link", { name: "Pricing", exact: true }).click();
  await expect(page).toHaveURL(/\/pricing$/);
});

test("the approved homepage visual family carries across public and account-entry pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of ["/about", "/solutions", "/pricing", "/privacy"]) {
    await page.goto(route);
    await expect(page.locator("main.public-page")).toBeVisible();
    const geometry = await page.evaluate(() => ({
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      mainBackground: getComputedStyle(document.querySelector("main")!).backgroundColor,
      headingAlign: getComputedStyle(document.querySelector("h1")!).textAlign,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
    }));
    expect(geometry).toMatchObject({
      bodyBackground: "rgb(0, 0, 0)",
      mainBackground: "rgb(0, 0, 0)",
      headingAlign: "center",
      overflow: false
    });
  }

  await page.goto("/login");
  await expect(page.locator("main.auth-surface")).toBeVisible();
  const loginGeometry = await page.evaluate(() => {
    const card = document.querySelector("main.auth-surface form")?.closest("[class*='border']");
    return {
      background: getComputedStyle(document.querySelector("main.auth-surface")!).backgroundColor,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      cardRadius: card ? Number.parseFloat(getComputedStyle(card).borderRadius) : 0
    };
  });
  expect(loginGeometry.background).toBe("rgb(0, 0, 0)");
  expect(loginGeometry.overflow).toBe(false);
  expect(loginGeometry.cardRadius).toBeGreaterThanOrEqual(24);
});

test("package cards open the exact interactive demo selected", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/packages");

  await expect(page.getByRole("button", { name: /^Demo (Standard|Pro|Enterprise)$/ })).toHaveCount(3);

  await page.getByRole("button", { name: "Demo Pro", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Pro", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toContainText("Unbooked estimate follow-up");
  await expect(page.locator("#package-demo-depth")).toHaveAttribute("aria-valuetext", /^Pro:/);

  const slider = page.locator("#package-demo-depth");
  await slider.focus();
  await slider.press("End");

  await expect(page.getByRole("tab", { name: "Enterprise", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toContainText("Multi-location coordination");
  await expect(slider).toHaveAttribute("aria-valuetext", /^Enterprise:/);

  const geometry = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    cardRadii: Array.from(document.querySelectorAll("main article"), (card) =>
      Number.parseFloat(getComputedStyle(card).borderRadius)
    )
  }));
  expect(geometry.overflow).toBe(false);
  expect(geometry.cardRadii.every((radius) => radius >= 22)).toBe(true);
});
