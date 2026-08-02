import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { getWorkerDefinitionsForPackage } from "../lib/workers/registry.ts";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

// Per the 2026-07-31 customer-facing website doctrine: the website presents
// CapriLinks as one complete product, not a build-progress dashboard. These
// phrases must never reach a customer-facing surface, even though the
// underlying commercial/checkout safeguards below remain fully enforced.
const BANNED_CUSTOMER_FACING_PHRASES = [
  /\bplanned\b/i,
  /not (?:currently )?available/i,
  /\bcoming soon\b/i,
  /\bin development\b/i,
  /future release/i,
  /managed release/i,
  /no production runtime/i,
  /not operational/i,
  /internal rollout/i,
  // "Handled by your team" was a 2026-07-31 first-pass substitute status --
  // rejected 2026-08-01 for weakening the product presentation. Do not
  // reintroduce it or an equivalent invented per-Worker status string.
  /handled by your team/i
];

test("canonical roster presents Standard as 2 Workers and Pro as all 5", () => {
  const standard = getWorkerDefinitionsForPackage("standard");
  const pro = getWorkerDefinitionsForPackage("pro");
  assert.equal(standard.length, 2);
  assert.equal(pro.length, 5);
  assert.ok(standard.every((worker) => pro.some((p) => p.roleId === worker.roleId)));
});

test("catalog copy presents both packages as complete, with no availability counts", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /Your virtual front desk and customer care team/);
  assert.match(src, /Your complete virtual front office/);
  assert.doesNotMatch(src, /availabilityHeadline/);
  assert.doesNotMatch(src, /availabilityDetail/);
  assert.match(src, /slug: "pro"[\s\S]*?selfServe: false/);
  assert.match(src, /commercialStatus: "not_for_general_purchase"/);
});

test("no customer-facing surface this pass touched exposes roadmap or build-status language", async () => {
  const files = [
    ["app", "page.tsx"],
    ["app", "pricing", "page.tsx"],
    ["app", "packages", "page.tsx"],
    ["app", "setup", "page.tsx"],
    ["app", "get-started", "page.tsx"],
    ["app", "(customer)", "billing", "page.tsx"],
    ["app", "(customer)", "(product)", "my-ai-workers", "page.tsx"],
    ["components", "worker-roster.tsx"],
    ["components", "package-worker-summary.tsx"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    for (const pattern of BANNED_CUSTOMER_FACING_PHRASES) {
      assert.doesNotMatch(src, pattern, `${parts.join("/")}: ${pattern}`);
    }
  }
});

test("every package surface renders a shared canonical roster component, never a bespoke one", async () => {
  // Two approved shared renderers exist: PackageWorkerSummary (compact
  // "what's included") and WorkerRoster (full per-Worker detail). A surface
  // may use either, but must not hand-roll roster markup or reach for the
  // rejected availability-badge roster, or Worker copy could drift.
  for (const parts of [
    ["app", "page.tsx"],
    ["app", "pricing", "page.tsx"],
    ["app", "packages", "page.tsx"],
    ["components", "package-onboarding-experience.tsx"],
    ["app", "get-started", "page.tsx"]
  ]) {
    const src = await readSource(...parts);
    assert.match(src, /PackageWorkerSummary|WorkerRoster|workers\.map/, parts.join("/"));
    assert.doesNotMatch(src, /PackageWorkerRoster|WorkerAvailabilityBadge/, parts.join("/"));
  }
});

test("every billing checkout control remains Standard-only", async () => {
  const [page, action] = await Promise.all([
    readSource("app", "(customer)", "billing", "page.tsx"),
    readSource("app", "actions", "checkout.ts")
  ]);
  assert.match(page, /isChargeableStandardPlan\(plan\.planCode\) \? \(/);
  assert.match(page, /isChargeableStandardPlan\(sub\.planCode\) \? \(/);
  assert.match(page, /Purchase Standard/);
  assert.doesNotMatch(page, /Start \{packageNameFromPlanCode\(plan\.planCode/);

  assert.match(action, /planSlugFromCode\(plan\.planCode\) !== "standard"/);
  assert.match(action, /await getChargeableStandardPlan\(planId\)[\s\S]*?create_pending_subscription/);
  assert.match(action, /await getChargeableStandardPlan\(subscription\.billing_plan_id\)/);
});

test("Pro cannot enter signup or onboarding", async () => {
  const [signup, onboarding, action] = await Promise.all([
    readSource("app", "signup", "page.tsx"),
    readSource("app", "onboarding", "page.tsx"),
    readSource("app", "actions", "onboarding.ts")
  ]);
  assert.match(signup, /if \(plan === "pro"\) redirect\("\/contact\?interest=pro"\)/);
  assert.match(onboarding, /if \(plan === "pro"\) redirect\("\/contact\?interest=pro"\)/);
  assert.match(action, /return value === "standard" \? value : null/);
});

test("customer Worker dashboard shows a badge only for the one Worker with a real account-level state", async () => {
  const src = await readSource("app", "(customer)", "(product)", "my-ai-workers", "page.tsx");
  // The real Worker keeps a genuine, computed status (Active / Ready to test /
  // Setup needed) and its "Open Worker" action.
  assert.match(src, /const current = worker\.roleId === "standard\.ai_receptionist"/);
  assert.match(src, /"Active"/);
  assert.match(src, /"Ready to test"/);
  assert.match(src, /"Setup needed"/);
  // Every other Worker gets no badge at all (status is null, not a
  // substitute string) -- only name, ownership statement, description, and
  // package relationship are shown.
  assert.match(src, /const status = current\s*\n\s*\?[\s\S]*?:\s*null;/);
  assert.match(src, /\{status \? <span[\s\S]*?<\/span> : null\}/);
  assert.match(src, /worker\.ownershipStatement/);
  assert.match(src, /Included in \{packageLabel\}/);
  assert.doesNotMatch(src, /handled by your team/i);
  for (const pattern of BANNED_CUSTOMER_FACING_PHRASES) {
    assert.doesNotMatch(src, pattern, String(pattern));
  }
});

test("closed self-service entry points route to real actions, never a release-state screen", async () => {
  const [login, signup, notice] = await Promise.all([
    readSource("app", "login", "page.tsx"),
    readSource("app", "signup", "page.tsx"),
    readSource("components", "assisted-access-notice.tsx")
  ]);

  // The retired ComingSoon screen must not come back in any form.
  await assert.rejects(
    () => readSource("components", "coming-soon.tsx"),
    /ENOENT/,
    "components/coming-soon.tsx must stay deleted"
  );
  // Scan rendered content only -- block comments explaining WHY the release-state
  // screen was removed are allowed to name it.
  const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const src of [login, signup, notice]) {
    const rendered = stripComments(src);
    assert.doesNotMatch(rendered, /coming soon|ComingSoon/i);
    assert.doesNotMatch(rendered, /check back|not ready|finishing touches|just yet|launching soon/i);
  }

  // The gates themselves are unchanged -- access control is preserved.
  assert.match(login, /BACC_CUSTOMER_LOGIN_ENABLED/);
  assert.match(signup, /BACC_PUBLIC_SIGNUP_ENABLED/);
  // Admin sign-in stays reachable for internal testing.
  assert.match(login, /showAdminLink/);

  // Each closed entry point offers an action that genuinely works today.
  assert.match(signup, /package-demo/);
  assert.match(signup, /\/contact/);
  assert.match(login, /\/contact/);
  // ...and the notice requires a primary action rather than a dead end.
  assert.match(notice, /primaryAction: \{ href: string; label: string \}/);
});

test("retired pro_plus scenario data is gone while compatibility handling stays", async () => {
  const [demo, experience, signup, onboarding] = await Promise.all([
    readSource("components", "package-demo-explorer.tsx"),
    readSource("components", "package-onboarding-experience.tsx"),
    readSource("app", "signup", "page.tsx"),
    readSource("app", "onboarding", "page.tsx")
  ]);

  // No unreachable scenario copy keyed to the retired slug.
  assert.doesNotMatch(demo, /^\s*pro_plus: \{/m);
  assert.doesNotMatch(experience, /^\s*pro_plus: \{/m);
  assert.doesNotMatch(experience, /pro_plus: "A second location/);

  // Defensive redirects for old links MUST remain.
  assert.match(signup, /plan === "pro_plus"/);
  assert.match(onboarding, /plan === "pro_plus"/);
});

test("commercial correction does not add Worker runtime components", async () => {
  const src = await readSource("lib", "workers", "registry.ts");
  for (const component of [
    "unimplemented.customer_care",
    "unimplemented.follow_up",
    "unimplemented.office_manager",
    "unimplemented.dispatcher"
  ]) {
    assert.match(src, new RegExp(component.replace(".", "\\.")));
  }
  assert.equal((src.match(/currentStatus: "not_started"/g) ?? []).length >= 4, true);
});
