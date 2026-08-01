import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

// lib/site-data.ts cannot be imported directly here: it has a real (non
// type-only) "@/lib/workers/registry" import, and plain `node --test`'s
// TypeScript type-stripping does not resolve the "@/" path alias (only
// Next.js's bundler does). lib/workers/registry.ts's own "@/lib/site-data"
// import is type-only (erased at strip time), so importing it alone works.
import { getWorkerDefinitionsForPackage, workerRegistry } from "../lib/workers/registry.ts";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

// Locked 2026-07-27 (docs/caprilinks-phase0-reconciliation-2026-07.md §3).
const CANONICAL_WORKER_NAMES = [
  "AI Receptionist",
  "AI Customer Care Representative",
  "AI Follow-Up Representative",
  "AI Office Manager",
  "AI Dispatcher"
];
const STANDARD_WORKER_NAMES = ["AI Receptionist", "AI Customer Care Representative"];
const PRO_ONLY_WORKER_NAMES = [
  "AI Follow-Up Representative",
  "AI Office Manager",
  "AI Dispatcher"
];
const RETIRED_WORKER_NAMES = [
  "Call Intake Specialist",
  "Lead Coordinator",
  "Scheduling Coordinator",
  "CRM Specialist",
  "Workflow Coordinator",
  "Customer Response Coordinator",
  "Follow-Up Coordinator",
  "Customer Service Representative",
  "Lead Specialist"
];

test("Standard consistently contains exactly its two canonical Workers", () => {
  const workers = getWorkerDefinitionsForPackage("standard");
  assert.deepEqual(
    workers.map((worker) => worker.publicTitle),
    STANDARD_WORKER_NAMES
  );
});

test("Pro consistently contains all five canonical Workers", () => {
  const workers = getWorkerDefinitionsForPackage("pro");
  assert.deepEqual(
    workers.map((worker) => worker.publicTitle),
    CANONICAL_WORKER_NAMES
  );
});

test("Enterprise resolves to the same five Workers as Pro (\"everything in Pro\")", () => {
  const pro = getWorkerDefinitionsForPackage("pro");
  const enterprise = getWorkerDefinitionsForPackage("enterprise");
  assert.deepEqual(
    enterprise.map((worker) => worker.roleId),
    pro.map((worker) => worker.roleId)
  );
  assert.equal(enterprise.length, 5);
});

test("no Pro-only Worker is advertised as included in Standard", () => {
  const standardTitles = new Set(
    getWorkerDefinitionsForPackage("standard").map((worker) => worker.publicTitle)
  );
  for (const proOnlyName of PRO_ONLY_WORKER_NAMES) {
    assert.equal(standardTitles.has(proOnlyName), false, proOnlyName);
  }
});

test("legacy (non-canonical) Workers never appear in any package's public roster", () => {
  for (const packageId of ["standard", "pro", "enterprise"]) {
    const workers = getWorkerDefinitionsForPackage(packageId);
    assert.ok(workers.every((worker) => worker.isCanonical === true), packageId);
    for (const worker of workers) {
      assert.equal(RETIRED_WORKER_NAMES.includes(worker.publicTitle), false, worker.publicTitle);
    }
  }
  // Confirms the retired titles still exist only as internal legacy
  // roleId-keyed entries, not as a sign they were deleted outright (real
  // database/route coupling depends on them -- lib/workers/registry.ts header).
  const legacyTitles = workerRegistry
    .filter((worker) => !worker.isCanonical)
    .map((worker) => worker.publicTitle);
  for (const retiredName of RETIRED_WORKER_NAMES) {
    assert.ok(legacyTitles.includes(retiredName), retiredName);
  }
});

test("every canonical Worker publishes an ownership statement, responsibilities, and limitations", () => {
  for (const worker of workerRegistry.filter((w) => w.isCanonical)) {
    assert.ok(worker.ownershipStatement && worker.ownershipStatement.length > 0, worker.roleId);
    assert.ok(Array.isArray(worker.responsibilities) && worker.responsibilities.length > 0, worker.roleId);
    assert.ok(Array.isArray(worker.limitations) && worker.limitations.length > 0, worker.roleId);
  }
});

test("canonical ownership statements match the 2026-07-31 governing Worker language exactly", () => {
  const byTitle = Object.fromEntries(
    workerRegistry
      .filter((worker) => worker.isCanonical)
      .map((worker) => [worker.publicTitle, worker.ownershipStatement])
  );
  assert.equal(byTitle["AI Receptionist"], "Owns first contact and intake.");
  assert.equal(
    byTitle["AI Customer Care Representative"],
    "Owns customer questions and routine resolution."
  );
  assert.equal(
    byTitle["AI Follow-Up Representative"],
    "Owns conversations still waiting for an outcome."
  );
  assert.equal(
    byTitle["AI Office Manager"],
    "Owns the administrative flow behind the business."
  );
  assert.equal(byTitle["AI Dispatcher"], "Owns the movement of service work.");
});

test("AI Office Manager is described as digital-only, never physical office management", () => {
  const officeManager = workerRegistry.find((w) => w.roleId === "pro.ai_office_manager");
  const combined = [
    officeManager.ownershipStatement,
    officeManager.plainDescription,
    officeManager.publicClaim,
    ...officeManager.responsibilities,
    ...officeManager.limitations
  ].join(" ");
  assert.match(combined, /digital/i);
  // A disclaimer must be able to name what it excludes -- check for the
  // explicit denial, not blanket absence of the words.
  assert.match(combined, /does not manage a physical office/i);
});

test("AI Dispatcher never claims real-time tracking, route optimization, or field-service integrations", () => {
  const dispatcher = workerRegistry.find((w) => w.roleId === "pro.ai_dispatcher");
  const combined = [
    dispatcher.plainDescription,
    dispatcher.publicClaim,
    ...dispatcher.responsibilities,
    ...dispatcher.limitations
  ].join(" ");
  assert.match(combined, /does not track technicians in real time/i);
  assert.match(combined, /does not integrate with field-service/i);
  assert.match(combined, /require human approval, not automatic dispatch/i);
});

test("outbound follow-up is not presented as autonomous or unsupervised", () => {
  const followUp = workerRegistry.find((w) => w.roleId === "pro.ai_follow_up_representative");
  // currentStatus is internal build-status tracking only (admin surfaces) and
  // must never drive customer-facing copy -- see the field's doc comment in
  // lib/workers/registry.ts and the 2026-07-31 customer-facing website doctrine.
  assert.equal(followUp.currentStatus, "not_started");
  const combined = followUp.limitations.join(" ");
  assert.match(combined, /unsupervised commitments, refunds, or contract changes/i);
});

test("internal build-status fields never leak into customer-facing publicClaim/responsibilities/limitations text", () => {
  const bannedPhrases = [
    /\bplanned\b/i,
    /not (?:currently )?available/i,
    /no production runtime/i,
    /not operational/i,
    /not yet (?:built|available)/i,
    /coming soon/i,
    /in development/i
  ];
  for (const worker of workerRegistry.filter((w) => w.isCanonical)) {
    const combined = [
      worker.publicClaim,
      worker.plainDescription,
      ...(worker.responsibilities ?? []),
      ...(worker.limitations ?? [])
    ].join(" ");
    for (const pattern of bannedPhrases) {
      assert.doesNotMatch(combined, pattern, `${worker.roleId}: ${pattern}`);
    }
  }
});

test("pricingPlans wires every package's workers field from the same canonical registry function", async () => {
  const src = await readSource("lib", "site-data.ts");
  assert.match(src, /workers: getWorkerDefinitionsForPackage\("standard"\)/);
  assert.match(src, /workers: getWorkerDefinitionsForPackage\("pro"\)/);
  assert.match(src, /workers: getWorkerDefinitionsForPackage\("enterprise"\)/);
  // Exactly three public packages -- Standard/Pro/Enterprise
  // (docs/caprilinks-phase0-reconciliation-2026-07.md §2).
  assert.match(src, /slug: "standard"/);
  assert.match(src, /slug: "pro"/);
  assert.match(src, /slug: "enterprise"/);
  assert.doesNotMatch(src, /slug: "pro_plus"/);
});

test("customer-facing surfaces this pass touched use only the five canonical Worker names", async () => {
  const files = [
    ["app", "page.tsx"],
    ["app", "pricing", "page.tsx"],
    ["app", "packages", "page.tsx"],
    ["app", "(customer)", "(product)", "my-ai-workers", "call-intake-specialist", "page.tsx"],
    ["components", "onboarding-form.tsx"]
  ];
  const retiredPattern = new RegExp(RETIRED_WORKER_NAMES.join("|"));
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.doesNotMatch(src, retiredPattern, parts.join("/"));
    assert.doesNotMatch(src, /\bPro\+/, parts.join("/"));
  }
});
