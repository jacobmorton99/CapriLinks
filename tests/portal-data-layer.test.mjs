import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

const customerPages = ["dashboard", "leads", "tasks", "notifications", "settings", "communication-hub"];
const portalServices = ["context", "dashboard", "leads", "tasks", "notifications", "settings"];

test("customer production pages no longer import sample data", async () => {
  // Product pages live under (product) route group after access gate refactor
  const sources = await Promise.all(customerPages.map((page) => readFile(
    path.join(root, "app", "(customer)", "(product)", page, "page.tsx"), "utf8"
  )));
  for (const source of sources) assert.doesNotMatch(source, /@\/lib\/sample-data/);
});

test("portal data services are server-only and workspace scoped", async () => {
  const sources = await Promise.all(portalServices.map((service) => readFile(
    path.join(root, "lib", "portal", `${service}.ts`), "utf8"
  )));
  for (const source of sources) assert.match(source, /^import "server-only";/);
  const combined = sources.join("\n");
  assert.match(combined, /getPortalQueryContext/);
  assert.match(combined, /workspace\.locationId/);
  assert.doesNotMatch(combined, /createAdminClient|SUPABASE_SERVICE_ROLE_KEY/);
});

test("shared pagination uses bounded keyset cursors", async () => {
  const pagination = await readFile(path.join(root, "lib", "portal", "pagination.ts"), "utf8");
  assert.match(pagination, /MAX_PORTAL_PAGE_SIZE = 50/);
  assert.match(pagination, /toString\("base64url"\)/);
  assert.match(pagination, /field}\.lt/);
  assert.match(pagination, /rows\.length > pageSize/);
  assert.doesNotMatch(pagination, /\.range\(/);
});

test("portal reads do not introduce unrestricted browser CRUD", async () => {
  const sources = await Promise.all([
    ...customerPages.map((page) => readFile(path.join(root, "app", "(customer)", "(product)", page, "page.tsx"), "utf8")),
    ...portalServices.map((service) => readFile(path.join(root, "lib", "portal", `${service}.ts`), "utf8"))
  ]);
  const combined = sources.join("\n");
  assert.doesNotMatch(combined, /"use client"/);
  assert.doesNotMatch(combined, /\.insert\(|\.update\(|\.delete\(|fetch\(.*method:\s*["'](?:POST|PATCH|DELETE)/s);
});

test("standard portal loading, empty, error, not-found, forbidden, and unavailable states exist", async () => {
  const states = await readFile(path.join(root, "components", "portal", "portal-states.tsx"), "utf8");
  for (const state of ["PortalLoadingState", "PortalEmptyState", "PortalErrorState", "PortalNotFoundState", "PortalForbiddenState", "PortalUnavailableState"]) {
    assert.match(states, new RegExp(`export function ${state}`));
  }
});
