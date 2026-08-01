import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { getWorkerDefinitionsForPackage } from "../lib/workers/registry.ts";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

test("canonical roster and production availability remain separate", () => {
  const standard = getWorkerDefinitionsForPackage("standard");
  const pro = getWorkerDefinitionsForPackage("pro");

  assert.deepEqual(
    standard.map((worker) => worker.availabilityState),
    ["available_during_managed_activation", "planned"]
  );
  assert.equal(pro.filter((worker) => worker.availabilityState === "available_during_managed_activation").length, 1);
  assert.equal(pro.filter((worker) => worker.availabilityState === "planned").length, 4);
  assert.equal(pro.length, 5);
});

test("catalog copy makes Standard 1-and-1 and Pro 1-and-4 visible", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /availabilityHeadline: "1 Worker currently available · 1 Worker planned"/);
  assert.match(src, /AI Receptionist is currently available through managed activation\. AI Customer Care Representative is planned and not currently available/);
  assert.match(src, /availabilityHeadline: "1 Worker currently available · 4 Workers planned"/);
  assert.match(src, /Pro is not currently available for general purchase/);
  assert.match(src, /slug: "pro"[\s\S]*?selfServe: false/);
});

test("homepage, pricing, packages, setup, and recommendation surfaces render the shared availability disclosure", async () => {
  for (const parts of [
    ["app", "page.tsx"],
    ["app", "pricing", "page.tsx"],
    ["app", "packages", "page.tsx"],
    ["app", "setup", "page.tsx"],
    ["app", "get-started", "page.tsx"]
  ]) {
    const src = await readSource(...parts);
    assert.match(src, /PackageAvailabilitySummary/, parts.join("/"));
  }
});

test("planned labels are visible without opening Worker details", async () => {
  const [roster, workersPage] = await Promise.all([
    readSource("components", "worker-roster.tsx"),
    readSource("app", "(customer)", "(product)", "my-ai-workers", "page.tsx")
  ]);
  const detailsStart = roster.indexOf("<details");
  const defaultView = roster.slice(0, detailsStart);
  assert.match(defaultView, /worker\.publicTitle/);
  assert.match(defaultView, /getAvailabilityLabel\(worker\.availabilityState\)/);
  assert.match(workersPage, /Planned — not currently available/);
  assert.match(workersPage, /no production runtime and cannot be activated for your business today/);
});

test("every billing checkout control is Standard-only and adjacent to the exact disclosure", async () => {
  const [page, action] = await Promise.all([
    readSource("app", "(customer)", "billing", "page.tsx"),
    readSource("app", "actions", "checkout.ts")
  ]);
  assert.match(page, /Only the AI Receptionist is currently available\. AI Customer Care Representative is planned\. You are purchasing the current managed Receptionist service, not two operating Worker runtimes\./);
  assert.match(page, /isChargeableStandardPlan\(plan\.planCode\) \? \(/);
  assert.match(page, /isChargeableStandardPlan\(sub\.planCode\) \? \(/);
  assert.match(page, /Purchase current managed AI Receptionist service/);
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
