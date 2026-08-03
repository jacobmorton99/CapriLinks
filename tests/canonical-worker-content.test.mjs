import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

const CANONICAL_TITLES = [
  "AI Receptionist",
  "AI Customer Care Representative",
  "AI Follow-Up Representative",
  "AI Office Manager",
  "AI Dispatcher"
];

const OWNERSHIP_STATEMENTS = [
  "Owns first contact and intake.",
  "Owns customer questions and routine resolution.",
  "Owns pending conversations and opportunities.",
  "Owns digital administrative flow and internal handoffs.",
  "Owns work assignment and service coordination."
];

test("the canonical public registry contains exactly five distinct Workers and ownership statements", async () => {
  const source = await readSource("lib", "workers", "registry.ts");
  const canonical = source.slice(
    source.indexOf("// Canonical Workers"),
    source.indexOf("// Legacy internal capability identifiers")
  );
  const titles = [...canonical.matchAll(/publicTitle: "([^"]+)"/g)].map((match) => match[1]);
  const ownership = [...canonical.matchAll(/ownershipStatement: "([^"]+)"/g)].map((match) => match[1]);

  assert.deepEqual(titles, CANONICAL_TITLES);
  assert.deepEqual(ownership, OWNERSHIP_STATEMENTS);
  assert.equal(new Set(titles).size, 5);
});

test("Standard has two Workers and Pro is cumulative with all five", async () => {
  const source = await readSource("lib", "workers", "registry.ts");
  const assignments = source.slice(
    source.indexOf("export const CANONICAL_WORKER_ROLE_IDS_BY_PACKAGE"),
    source.indexOf("export function getWorkerDefinition")
  );
  const idsFor = (packageName) => {
    const block = assignments.match(new RegExp(`${packageName}: \\[([\\s\\S]*?)\\]`))?.[1] ?? "";
    return [...block.matchAll(/"((?:standard|pro)\.[^"]+)"/g)].map((match) => match[1]);
  };

  assert.deepEqual(idsFor("standard"), [
    "standard.ai_receptionist",
    "standard.ai_customer_care_representative"
  ]);
  assert.deepEqual(idsFor("pro"), [
    "standard.ai_receptionist",
    "standard.ai_customer_care_representative",
    "pro.ai_follow_up_representative",
    "pro.ai_office_manager",
    "pro.ai_dispatcher"
  ]);
  assert.match(source, /packageId === "pro"[\s\S]*CANONICAL_WORKER_ROLE_IDS_BY_PACKAGE\.pro/);
  assert.match(source, /: \[\];/);
});

test("public package sources consume the canonical roster and keep Enterprise contract-defined", async () => {
  const [siteData, pricing, packages, roster] = await Promise.all([
    readSource("lib", "site-data.ts"),
    readSource("app", "pricing", "page.tsx"),
    readSource("app", "packages", "page.tsx"),
    readSource("components", "package-worker-roster.tsx")
  ]);

  assert.match(siteData, /workers: getWorkerDefinitionsForPackage\("standard"\)/);
  assert.match(siteData, /workers: getWorkerDefinitionsForPackage\("pro"\)/);
  assert.match(siteData, /workers: getWorkerDefinitionsForPackage\("enterprise"\)/);
  assert.match(siteData, /Enterprise does not publish a fixed Worker roster or feature entitlement/);
  for (const page of [pricing, packages]) {
    assert.match(page, /<PackageWorkerRoster workers=\{plan\.workers\}/);
    assert.match(page, /contract-defined|Contract-defined/);
  }
  assert.match(roster, /worker\.ownershipStatement/);
  assert.match(roster, /worker\.publicResponsibilities\.map/);
  assert.match(roster, /No production responsibilities are enabled for this Worker yet/);
  assert.match(roster, /worker\.publicLimitations\.map/);
});

test("customer-facing package and Worker surfaces do not publish legacy Worker names", async () => {
  const sources = await Promise.all([
    readSource("app", "page.tsx"),
    readSource("app", "pricing", "page.tsx"),
    readSource("app", "packages", "page.tsx"),
    readSource("app", "get-started", "page.tsx"),
    readSource("app", "solutions", "page.tsx"),
    readSource("components", "onboarding-form.tsx"),
    readSource("components", "package-demo-explorer.tsx"),
    readSource("components", "package-onboarding-experience.tsx"),
    readSource("app", "(customer)", "(product)", "my-ai-workers", "page.tsx"),
    readSource("app", "(customer)", "(product)", "my-ai-workers", "call-intake-specialist", "page.tsx")
  ]);
  const publicSource = sources.join("\n");

  for (const legacyName of [
    "Call Intake Specialist",
    "Customer Response Coordinator",
    "Lead Coordinator",
    "Scheduling Coordinator",
    "Follow-Up Coordinator",
    "CRM Specialist",
    "Workflow Coordinator",
    "Customer Service Representative",
    "Lead Specialist"
  ]) {
    assert.doesNotMatch(publicSource, new RegExp(legacyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("planned Workers and unsupported actions are not presented as operational", async () => {
  const [registry, siteData, demo, experience, matrix] = await Promise.all([
    readSource("lib", "workers", "registry.ts"),
    readSource("lib", "site-data.ts"),
    readSource("components", "package-demo-explorer.tsx"),
    readSource("components", "package-onboarding-experience.tsx"),
    readSource("docs", "caprilinks-worker-capability-matrix-2026-07-31.md")
  ]);
  const canonical = registry.slice(
    registry.indexOf("// Canonical Workers"),
    registry.indexOf("// Legacy internal capability identifiers")
  );

  assert.match(canonical, /runtimeComponent: "unimplemented\.customer_care"[\s\S]*availabilityState: "planned"/);
  assert.match(canonical, /runtimeComponent: "unimplemented\.follow_up"[\s\S]*availabilityState: "planned"/);
  assert.match(canonical, /runtimeComponent: "unimplemented\.office_manager"[\s\S]*availabilityState: "planned"/);
  assert.match(canonical, /runtimeComponent: "unimplemented\.dispatcher"[\s\S]*availabilityState: "planned"/);
  assert.match(canonical, /No external action tools are connected/);
  assert.match(siteData, /No connected booking, transfer, lead-creation, or staff-notification tools/);
  assert.match(demo, /does not simulate those planned Workers taking production action/);
  assert.match(experience, /All three are planned and not available for production use/);
  assert.match(matrix, /This is a content assessment only; it does not grant an entitlement or enable a runtime/);
});

