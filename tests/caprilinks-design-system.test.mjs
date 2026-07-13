import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function source(path) {
  return readFile(new URL(`../${path}`, import.meta.url), "utf8");
}

test("homepage keeps the locked CapriLinks editorial sequence", async () => {
  const page = await source("app/page.tsx");
  const sequence = [
    "worker-system",
    "Customer access",
    'id="solutions"',
    'id="profile"',
    'id="plans"',
    "Start focused."
  ];
  let previous = -1;
  for (const marker of sequence) {
    const next = page.indexOf(marker);
    assert.ok(next > previous, `${marker} must appear in the locked page order`);
    previous = next;
  }
  assert.match(page, /pricingPlans\.map/);
  assert.doesNotMatch(page, /href="#"/);
});

test("official logo system exposes numbered application assignments", async () => {
  const logo = await source("components/caprilinks-logo.tsx");
  for (const variant of ["primary", "horizontal", "app-icon", "filled-icon", "outline-icon", "circle-icon", "minimal", "monochrome"]) {
    assert.match(logo, new RegExp(`"${variant}"`));
  }

  const publicShell = await source("components/public-shell.tsx");
  const customerShell = await source("components/customer-shell.tsx");
  const adminShell = await source("components/admin-shell.tsx");
  assert.match(publicShell, /variant="horizontal"/);
  assert.match(publicShell, /variant="primary"/);
  assert.match(customerShell, /variant="horizontal"/);
  assert.match(customerShell, /variant="minimal"/);
  assert.match(adminShell, /variant="horizontal"/);
  assert.match(adminShell, /variant="minimal"/);
});

test("active application surfaces do not use the deprecated raster logo", async () => {
  const sources = await Promise.all([
    source("components/brand-logo.tsx"),
    source("components/public-shell.tsx"),
    source("components/customer-shell.tsx"),
    source("components/admin-shell.tsx"),
    source("app/layout.tsx")
  ]);
  assert.doesNotMatch(sources.join("\n"), /caprilinks-logo-mark\.png/);
  assert.match(sources.at(-1), /caprilinks-app-icon\.svg/);
});

test("design source of truth locks tokens, portals, and responsive review widths", async () => {
  const design = await source("docs/caprilinks-design-source-of-truth-2026-07.md");
  for (const value of ["#060606", "#0D0D0D", "#F5F5F1", "#D8B15D", "#EFD18D", "1536", "768", "430", "390"]) {
    assert.match(design, new RegExp(value.replace("#", "\\#"), "i"));
  }
  assert.match(design, /customer portal/i);
  assert.match(design, /admin portal/i);
  assert.match(design, /CONNECTIONS THAT ELEVATE/);
});
