import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

async function source(path) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

async function sourceTree(path) {
  const directory = new URL(`../${path}/`, import.meta.url);
  const entries = await readdir(directory, { withFileTypes: true });
  const sources = [];

  for (const entry of entries) {
    const childPath = `${path}/${entry.name}`;
    if (entry.isDirectory()) {
      sources.push(...await sourceTree(childPath));
    } else if (/\.(?:css|js|jsx|mjs|ts|tsx)$/.test(entry.name)) {
      sources.push(await source(childPath));
    }
  }

  return sources;
}

test("homepage keeps the conversion-focused CapriLinks customer sequence", async () => {
  const page = await source("app/page.tsx");
  const sequence = [
    'data-testid="homepage-wordmark-lockup"',
    'data-testid="homepage-product-definition"',
    'id="profile"',
    'id="deployment"',
    "Choose how much front-office responsibility CapriLinks takes on.",
    'id="journey"',
    'id="questions"',
    'id="contact"'
  ];
  let previous = -1;
  for (const marker of sequence) {
    const next = page.indexOf(marker);
    assert.ok(next > previous, `${marker} must appear in the approved page order`);
    previous = next;
  }
  assert.doesNotMatch(page, /href="#"/);
  assert.doesNotMatch(page, /WorkerSystemExplorer/);
  assert.doesNotMatch(page, /HomepageRequestExperience/);
});

test("application surfaces use only the presentation-board logo variants assigned to their context", async () => {
  const publicShell = await source("components/public-shell.tsx");
  const customerShell = await source("components/customer-shell.tsx");
  const adminShell = await source("components/admin-shell.tsx");
  const brandLogo = await source("components/brand-logo.tsx");
  for (const shell of [publicShell, customerShell, adminShell]) {
    assert.match(shell, /CapriLinksHorizontalLogo/);
    assert.doesNotMatch(shell, /CapriLinksLogo/);
  }
  assert.match(customerShell, /CapriLinksSymbolLogo/);
  assert.match(adminShell, /CapriLinksSymbolLogo/);
  assert.match(brandLogo, /CapriLinksHorizontalLogo/);
  assert.match(brandLogo, /CapriLinksPrimaryLogo/);
  assert.match(brandLogo, /CapriLinksSymbolLogo/);
});

test("public surfaces keep the exact approved 626 by 220 horizontal PNG for non-home navigation and the footer", async () => {
  const [asset, component, shell] = await Promise.all([
    readFile(new URL("../public/brand/caprilinks-horizontal-lockup-v1.png", import.meta.url)),
    source("components/brand/CapriLinksHorizontalLogo.tsx"),
    source("components/public-shell.tsx")
  ]);
  assert.equal(
    createHash("sha256").update(asset).digest("hex"),
    "6957b51dea76f808a44c8c299f3297508374a64761ef1b23d33a10092752946d"
  );
  assert.match(component, /width=\{626\}/);
  assert.match(component, /height=\{220\}/);
  assert.match(component, /unoptimized/);
  assert.match(component, /object-contain/);
  assert.match(component, /presentation\?: "full" \| "navigation"/);
  assert.match(component, /data-brand-crop/);
  assert.match(component, /aspect-\[57\/13\]/);
  assert.doesNotMatch(component, /object-cover|\bfill\b|filter|opacity|mix-blend|mask/);
  assert.match(shell, /<CapriLinksHorizontalLogo presentation="navigation" \/>/);
});

test("homepage preserves the approved rounded editorial geometry, centered wordmark detail, and one package CTA", async () => {
  const [page, styles, shell] = await Promise.all([
    source("app/page.tsx"),
    source("app/home.module.css"),
    source("components/public-shell.tsx")
  ]);
  for (const marker of ["profileBoard", "deployment", "journeyGrid", "final"]) {
    assert.match(page, new RegExp(`styles\\.${marker}`));
  }
  for (const radius of ["24px", "28px", "22px"]) assert.match(styles, new RegExp(radius));
  for (const marker of ["heroWordmarkName", "heroWordmarkRule", "heroWordmarkTagline"]) {
    assert.match(styles, new RegExp(marker));
  }
  assert.match(page, /homepage-wordmark-lockup/);
  assert.doesNotMatch(page, /HomepageRequestExperience/);
  assert.match(shell, /\{homepage \? \([\s\S]*?<CapriLinksSymbolLogo \/>[\s\S]*?homepage-header-wordmark/);
  assert.match(shell, /Compare Packages/);
});

test("compact app surfaces use the exact founder-supplied standalone symbol", async () => {
  const [asset, component, layout] = await Promise.all([
    readFile(new URL("../public/brand/caprilinks-symbol-official.png", import.meta.url)),
    source("components/brand/CapriLinksSymbolLogo.tsx"),
    source("app/layout.tsx")
  ]);
  assert.equal(
    createHash("sha256").update(asset).digest("hex"),
    "c7a40c7d46b4f6fecf38115677adcc04f7a8f7f2e9df443750895f585617a486"
  );
  assert.match(component, /width=\{184\}/);
  assert.match(component, /height=\{199\}/);
  assert.match(component, /caprilinks-symbol-official\.png/);
  assert.match(component, /unoptimized/);
  assert.doesNotMatch(component, /svg|filter|opacity|mix-blend|mask/);
  assert.match(layout, /caprilinks-symbol-official\.png/);
});

test("homepage uses authoritative package, location, usage, boundary, and journey data", async () => {
  const page = await source("app/page.tsx");

  for (const authority of [
    "pricingPlans",
    // WorkerRoster is the approved shared roster renderer. PackageWorkerRoster
    // was rejected: it rendered per-Worker availability badges, which the
    // customer-facing doctrine bans.
    "WorkerRoster",
    "PUBLIC_CUSTOMER_JOURNEY",
    "PER_LOCATION_RULE",
    "ORDER_USAGE_DISCLOSURES",
    "PackageSelectLink"
  ]) {
    assert.match(page, new RegExp(authority));
  }
  assert.doesNotMatch(page, /PackageWorkerRoster|WorkerAvailabilityBadge/);
  assert.match(page, /pricingPlans\.map\(\(plan\) =>/);
  assert.match(page, /PUBLIC_CUSTOMER_JOURNEY\.map\(\(stage, index\) =>/);
  // Acquisition path follows the internal commercial control: only a
  // self-serve package may reach /setup; the rest route to a conversation.
  assert.match(page, /plan\.selfServe \? `\/setup\?plan=\$\{plan\.slug\}` : `\/contact\?interest=\$\{plan\.slug\}`/);
  assert.match(page, /Get Started with \$\{plan\.name\}/);
  assert.match(page, /Talk to Sales About Pro/);
  assert.doesNotMatch(page, /testimonial|trusted by \d|spots remaining|limited time/i);
});

test("the public journey is four customer steps, with the seven internal stages kept internal", async () => {
  const [journey, page] = await Promise.all([
    source("lib/customer-journey.ts"),
    source("app/page.tsx")
  ]);
  const publicBlock = journey.slice(
    journey.indexOf("PUBLIC_CUSTOMER_JOURNEY"),
    journey.indexOf("PUBLIC_JOURNEY_FOOTNOTE")
  );
  const titles = [...publicBlock.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titles, [
    "Choose Your Package",
    "Set Up Your Business",
    "Review and Test",
    "Activate CapriLinks"
  ]);
  // Operational stages the customer does not perform must not be marketed.
  assert.doesNotMatch(publicBlock, /Experience CapriLinks|Approve Activation|Go Live/);
  assert.doesNotMatch(page, /Seven clear stages|seven stages/i);
  assert.match(page, /From signup to live in four steps\./);
  // The internal progression is retained for DB/admin/support tracking.
  assert.match(journey, /INTERNAL_ACTIVATION_STAGES/);
  for (const stage of ["Package selected", "Payment confirmed", "Configuration verified", "Live"]) {
    assert.match(journey, new RegExp(stage));
  }
});

test("active application surfaces do not use the deprecated raster logo", async () => {
  const [appSources, componentSources, layout] = await Promise.all([
    sourceTree("app"),
    sourceTree("components"),
    source("app/layout.tsx")
  ]);
  const activeSources = [...appSources, ...componentSources].join("\n");

  assert.doesNotMatch(activeSources, /caprilinks-logo-mark\.png/);
  assert.doesNotMatch(
    activeSources,
    /caprilinks-(?:app-icon|primary-gold|horizontal-gold|symbol-gold|symbol-white|monochrome-(?:black|white))\.svg/
  );
  assert.doesNotMatch(activeSources, /@\/components\/caprilinks-logo/);
  assert.match(layout, /caprilinks-symbol-official\.png/);
});

test("every shared BrandLogo use declares its presentation-board variant explicitly", async () => {
  const [appSources, componentSources, selector, onboarding] = await Promise.all([
    sourceTree("app"),
    sourceTree("components"),
    source("components/brand-logo.tsx"),
    source("app/onboarding/page.tsx")
  ]);
  const activeSources = [...appSources, ...componentSources].join("\n");
  const calls = activeSources.match(/<BrandLogo\b[^>]*>/g) ?? [];

  assert.ok(calls.length > 0);
  for (const call of calls) {
    assert.match(call, /\bvariant="(?:primary|horizontal|symbol)"/);
  }
  assert.match(selector, /variant:\s*BrandLogoVariant/);
  assert.doesNotMatch(selector, /variant\s*=\s*"horizontal"/);
  assert.match(onboarding, /<BrandLogo variant="horizontal" size="md" \/>/);
});

test("design source of truth locks tokens, portals, and responsive review widths", async () => {
  const design = await source("docs/caprilinks-design-source-of-truth-2026-07.md");
  for (const value of ["#000000", "#0B0B09", "#12110E", "#181713", "#F5F5F1", "#D8B15D", "#EFD18D", "1536", "768", "430", "390"]) {
    assert.match(design, new RegExp(value.replace("#", "\\#"), "i"));
  }
  assert.match(design, /customer portal/i);
  assert.match(design, /admin portal/i);
  assert.match(design, /CONNECTIONS THAT ELEVATE/);
});

test("the homepage visual system extends across public, auth, setup, customer, and admin surfaces", async () => {
  const [styles, publicShell, authCard, adminLogin, accessNotice, onboarding, customerShell, adminShell] =
    await Promise.all([
      source("app/globals.css"),
      source("components/public-shell.tsx"),
      source("components/auth-card.tsx"),
      source("components/admin-login-form.tsx"),
      // ComingSoon was retired for exposing release state; the assisted-access
      // notice replaced it and must carry the same brand surface.
      source("components/assisted-access-notice.tsx"),
      source("app/onboarding/page.tsx"),
      source("components/customer-shell.tsx"),
      source("components/admin-shell.tsx")
    ]);

  assert.match(styles, /--cl-bg:\s*#000000/i);
  assert.match(styles, /\.public-page\s*>\s*section:first-child/);
  assert.match(styles, /width:\s*min\(1464px,\s*calc\(100%\s*-\s*72px\)\)/);
  assert.match(styles, /\.auth-surface/);
  assert.match(styles, /\.journey-surface/);
  assert.match(styles, /\.portal-bg[\s\S]*background:\s*#000/);
  assert.match(publicShell, /className="public-page"/);
  assert.match(authCard, /className="auth-surface"/);
  assert.match(adminLogin, /className="auth-surface"/);
  assert.match(accessNotice, /brand-state-surface/);
  assert.match(onboarding, /className="journey-surface"/);
  assert.match(customerShell, /portal-bg min-h-screen/);
  assert.match(adminShell, /admin-portal-bg min-h-screen/);
});

test("customer and admin workspaces share the homepage surface rhythm and navigation semantics", async () => {
  const [styles, adminSources, customerShell, adminShell] = await Promise.all([
    source("app/globals.css"),
    sourceTree("app/(admin)/admin"),
    source("components/customer-shell.tsx"),
    source("components/admin-shell.tsx")
  ]);
  const admin = adminSources.join("\n");

  assert.doesNotMatch(admin, /max-w-7xl flex-col gap-6 px-4 py-7/);
  assert.match(styles, /\.page-shell\s*\{[^}]*max-w-\[1464px\]/);
  assert.match(styles, /\.admin-portal-bg \.portal-content th/);
  assert.match(styles, /border-color:\s*rgba\(216,177,93,\.2\)/);
  assert.match(customerShell, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(adminShell, /aria-current=\{active \? "page" : undefined\}/);
});

test("design source of truth locks the restrained portal status treatment, not bright semantic fills", async () => {
  const design = await source("docs/caprilinks-design-source-of-truth-2026-07.md");
  assert.doesNotMatch(design, /retain their semantic success, warning, and danger colors/);
  assert.match(design, /restrained icon/i);
  assert.match(design, /no decorative gradients/i);
});
