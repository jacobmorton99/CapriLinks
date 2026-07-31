import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsRoot = path.join(root, "supabase", "migrations");
const packageRoot = path.join(root, "scripts", "production-migration");
const phase2PackageRoot = path.join(
  root,
  "scripts",
  "profile-review-agent-phase2"
);

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

async function migrationNames() {
  return (await readdir(migrationsRoot))
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

test("repository has the frozen 68, Phase 2 four, and Phase 3A correction", async () => {
  const names = await migrationNames();
  const versions = names.map((name) => name.split("_", 1)[0]);

  // Phase 6B-R3 appended 202607310001 (model-output v1->v2); two follow-up
  // corrections then appended 202607310002 (system-prompt v1->v2, the Phase
  // 6B-R4 primary_field_ref/evidence-alignment clarification) and
  // 202607310003 (system-prompt v2->v3, the Phase 6B-R4
  // category-to-permitted-section CATEGORY RULES clarification); every
  // earlier position and hash below is unchanged.
  assert.equal(names.length, 76);
  assert.equal(new Set(versions).size, 76);
  assert.equal(
    names[20],
    "202606150002_subscription_status_preflight_values.sql"
  );
  assert.equal(
    names[24],
    "2026061600040_email_billing_lifecycle_preflight_values.sql"
  );
  assert.equal(
    names[66],
    "202607280001_location_scoped_pro_catalog_and_cardinality.sql"
  );
  assert.equal(
    names[67],
    "202607280002_disable_subscription_and_billing_writes.sql"
  );
  assert.deepEqual(names.slice(68, 72), [
    "202607280003_profile_review_agent_capability.sql",
    "202607280004_profile_review_agent_foundation.sql",
    "202607280005_legacy_ai_prescreen_archive_foundation.sql",
    "202607280006_legacy_ai_prescreen_archive_execute.sql"
  ]);
  assert.equal(
    names[72],
    "202607280007_profile_review_agent_runtime_safety_corrections.sql"
  );
  assert.equal(
    names[73],
    "202607310001_profile_review_agent_output_schema_v2.sql"
  );
  assert.equal(
    names[74],
    "202607310002_profile_review_agent_prompt_v2.sql"
  );
  assert.equal(
    names[75],
    "202607310003_profile_review_agent_prompt_v3.sql"
  );
  assert.ok(
    !names.includes(
      "2026061600080_email_billing_lifecycle_preflight_values.sql"
    )
  );
});

test("49-file production manifest is complete, ordered, and hash locked", async () => {
  const names = await migrationNames();
  const manifest = (await readFile(
    path.join(packageRoot, "migration-order.sha256"),
    "utf8"
  ))
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [name, hash] = line.split("|");
      return { name, hash };
    });

  assert.equal(manifest.length, 49);
  assert.deepEqual(
    manifest.map(({ name }) => name),
    names.slice(19, 68)
  );

  for (const { name, hash } of manifest) {
    const contents = await readFile(path.join(migrationsRoot, name));
    const actual = createHash("sha256").update(contents).digest("hex");
    assert.equal(actual, hash, `${name} hash`);
  }
});

test("four-file Phase 2 manifest is ordered and hash locked", async () => {
  const names = await migrationNames();
  const manifest = (await readFile(
    path.join(phase2PackageRoot, "phase2-migration-order.sha256"),
    "utf8"
  ))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [name, hash] = line.split("|");
      return { name, hash };
    });

  assert.equal(manifest.length, 4);
  assert.deepEqual(
    manifest.map(({ name }) => name),
    names.slice(68, 72)
  );

  for (const { name, hash } of manifest) {
    const contents = await readFile(path.join(migrationsRoot, name));
    const actual = createHash("sha256").update(contents).digest("hex");
    assert.equal(actual, hash, `${name} hash`);
  }
});

test("corrective migrations retain their required safety behavior", async () => {
  const subscriptionEnums = await readSource(
    "supabase",
    "migrations",
    "202606150002_subscription_status_preflight_values.sql"
  );
  assert.match(subscriptionEnums, /add value if not exists 'pending_payment'/i);
  assert.match(subscriptionEnums, /add value if not exists 'pending_activation'/i);
  assert.match(subscriptionEnums, /add value if not exists 'suspended'/i);

  const emailEnums = await readSource(
    "supabase",
    "migrations",
    "2026061600040_email_billing_lifecycle_preflight_values.sql"
  );
  for (const value of [
    "payment_confirmed",
    "past_due",
    "suspended",
    "reactivated"
  ]) {
    assert.match(emailEnums, new RegExp(`add value if not exists '${value}'`, "i"));
  }

  const locationPro = await readSource(
    "supabase",
    "migrations",
    "202607280001_location_scoped_pro_catalog_and_cardinality.sql"
  );
  assert.match(locationPro, /ai_business_operations_location_monthly/);
  assert.match(locationPro, /is_active[\s\S]*false/i);
  assert.match(locationPro, /subscriptions_one_open_location_idx/);
  assert.match(locationPro, /'suspended'/);
  assert.doesNotMatch(locationPro, /insert into public\.subscriptions/i);

  const lock = await readSource(
    "supabase",
    "migrations",
    "202607280002_disable_subscription_and_billing_writes.sql"
  );
  assert.match(lock, /revoke all on function public\.create_pending_subscription/i);
  assert.match(lock, /revoke insert, update, delete on table public\.subscriptions/i);
});

test("Checkout requires its independent disabled-by-default application flag", async () => {
  const checkout = await readSource("lib", "billing", "stripe-checkout.ts");
  const productionEnv = await readSource(".env.example");
  const localEnv = await readSource(".env.local.example");
  const runner = await readSource(
    "scripts",
    "production-migration",
    "Invoke-ProductionMigration.ps1"
  );

  assert.match(
    checkout,
    /process\.env\.BACC_STRIPE_CHECKOUT_ENABLED === "true"/
  );
  assert.match(productionEnv, /^BACC_STRIPE_CHECKOUT_ENABLED=false$/m);
  assert.match(localEnv, /^BACC_STRIPE_CHECKOUT_ENABLED=false$/m);
  assert.match(runner, /CheckoutFeatureFlagDisabled/);
});

test("billing unlock is a separate approval-gated, least-privilege operation", async () => {
  const unlockRunner = await readSource(
    "scripts",
    "production-migration",
    "Invoke-BillingUnlock.ps1"
  );
  const unlockSql = await readSource(
    "scripts",
    "production-migration",
    "billing-unlock.sql"
  );
  const assertions = await readSource(
    "scripts",
    "production-migration",
    "billing-unlock-assertions.sql"
  );
  const relock = await readSource(
    "scripts",
    "production-migration",
    "billing-relock.sql"
  );

  assert.match(
    unlockRunner,
    /APPROVED-CAPRILINKS-BILLING-UNLOCK-20260728/
  );
  assert.match(unlockRunner, /PostDeploymentVerificationPassed/);
  assert.match(unlockRunner, /CheckoutFeatureFlagDisabled/);
  assert.match(unlockRunner, /--single-transaction/);
  assert.match(
    unlockSql,
    /grant execute on function public\.create_pending_subscription\(uuid, uuid\)[\s\S]*to authenticated/i
  );
  assert.match(
    unlockSql,
    /revoke insert, update, delete on table public\.subscriptions/i
  );
  assert.match(assertions, /Pro catalog became active during billing unlock/);
  assert.match(
    relock,
    /202607280002_disable_subscription_and_billing_writes\.sql/
  );
});
