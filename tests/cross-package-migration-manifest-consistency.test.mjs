// Cross-package integration check: does NOT belong to, and is not owned by,
// either the Profile Review Agent package or the Stripe production-migration
// package individually. It exists solely to prove those two independently
// committed packages agree on which migrations are "pending" beyond the
// Profile Review Agent's own frozen-68 prefix.
//
// This test runs only when both packages are present on disk. On a clean
// checkout of the Profile Review Agent commit alone (the Stripe production-
// migration package intentionally excluded), the comparison file does not
// exist and this test explicitly, visibly SKIPS with a stated reason — it
// never fails, and it is never silently absent from the suite's output.
// Neither package's own test file should re-import this dependency: see
// tests/profile-review-agent-phase2-migrations.test.mjs's comment at the
// same assertion's former location, and keep any future Stripe
// production-migration test suite free of a hard dependency on the Profile
// Review Agent's manifest files existing.

import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const packageRoot = path.join(root, "scripts", "profile-review-agent-phase2");
const productionManifestPath = path.join(
  root,
  "scripts",
  "production-migration",
  "migration-order.sha256"
);

async function readManifest(fileName) {
  return (await readFile(path.join(packageRoot, fileName), "utf8"))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [name, hash] = line.split("|");
      return { name, hash };
    });
}

async function fileExists(candidatePath) {
  try {
    await access(candidatePath);
    return true;
  } catch {
    return false;
  }
}

test(
  "Stripe production-migration pending list agrees with the frozen-68 prefix (skips when that package is not committed)",
  async (t) => {
    if (!(await fileExists(productionManifestPath))) {
      t.skip(
        "scripts/production-migration/migration-order.sha256 is not present " +
          "(the Stripe production-migration package is not committed in this " +
          "checkout) — this cross-package check has nothing to compare and is " +
          "not a Profile Review Agent failure."
      );
      return;
    }

    const frozen = await readManifest("frozen-68-migration-order.sha256");
    const productionPending = (
      await readFile(productionManifestPath, "utf8")
    )
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.split("|", 1)[0]);

    assert.deepEqual(
      frozen.slice(19).map(({ name }) => name),
      productionPending,
      "the Stripe production-migration package's pending-migration list must " +
        "exactly match positions 20-68 of the Profile Review Agent's frozen " +
        "prefix"
    );
  }
);
