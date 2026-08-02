import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

test("activation review loads the revision pinned to the managed activation", async () => {
  const page = await readSource("app", "(customer)", "activation", "page.tsx");
  const targetLoader =
    page.match(
      /async function getActivationTargetRevision\(revisionId: string\) \{([\s\S]*?)\n\}/
    )?.[1] ?? "";

  assert.match(
    targetLoader,
    /\.from\("business_ai_profile_revisions"\)[\s\S]*\.eq\("id", revisionId\)[\s\S]*\.maybeSingle\(\)/
  );
  assert.match(
    page,
    /activation\?\.profile_revision_id\s*\?\s*getActivationTargetRevision\(activation\.profile_revision_id\)/
  );
  assert.match(
    page,
    /reviewedRevision\.id === activation\.profile_revision_id[\s\S]*reviewedRevision\.status === "approved"/
  );
  assert.match(
    page,
    /<CustomerActivationConfigurationReview[\s\S]*revision=\{reviewedRevision\}[\s\S]*context=\{approvalContext\}/
  );
});

test("customer review renders the full approved Setup Brief and the package Worker roster", async () => {
  const review = await readSource(
    "components",
    "customer-activation-configuration-review.tsx"
  );

  assert.match(review, /Full approved Setup Brief/);
  for (const section of [
    "Business information",
    "Responses & communication rules",
    "Escalation & handoff behavior",
    "Identity & goal",
    "Hours",
    "Services",
    "Service areas",
    "Staff & handoff contacts",
    "Lead qualification rules",
    "Scheduling rules",
    "CRM rules",
    "Workflow rules",
    "Knowledge sources"
  ]) {
    assert.match(review, new RegExp(section), section);
  }

  for (const approvedContent of [
    "revision.communicationRules",
    "revision.escalationRules",
    "revision.leadQualificationRules",
    "revision.schedulingRules",
    "revision.crmRules",
    "revision.workflowRules",
    "revision.faqs.map",
    "revision.policies.map",
    "revision.knowledgeSources"
  ]) {
    assert.ok(
      review.includes(approvedContent),
      `review must render ${approvedContent}`
    );
  }

  assert.match(review, /getWorkerDefinitionsForPackage\(planSlug\)/);
  // Customer-facing doctrine (2026-07-31): the roster shows what each Worker
  // OWNS, never a per-Worker availability/build-status label. The former
  // getAvailabilityLabel(worker.availabilityState) badge and the "Planned
  // Workers are not activated" note are both retired.
  assert.doesNotMatch(review, /getAvailabilityLabel|availabilityState/);
  assert.doesNotMatch(review, /Planned Workers/);
  assert.match(review, /\{worker\.ownershipStatement\}/);
  assert.match(review, /\{worker\.publicClaim\}/);
  assert.match(
    review,
    /Only the Workers configured and verified for this[\s\S]*location are activated\./
  );
  assert.match(
    review,
    /approved revision pinned to this activation[\s\S]*not a newer[\s\S]*working draft\./
  );
});

test("customer authorization is bounded to the fingerprinted profile, package, route, and evidence", async () => {
  const [approval, form] = await Promise.all([
    readSource("lib", "activation", "customer-approval.ts"),
    readSource("components", "customer-activation-approval-form.tsx")
  ]);
  const statement =
    approval.match(
      /export const CUSTOMER_ACTIVATION_STATEMENT =\s*"([^"]+)";/
    )?.[1] ?? "";

  for (const term of [
    "exact Business AI Profile version",
    "target package",
    "phone route",
    "recorded verification evidence",
    "this verified configuration"
  ]) {
    assert.match(statement, new RegExp(term), term);
  }
  assert.doesNotMatch(
    statement,
    /\b(?:all locations|all future|future changes|unlimited|any configuration)\b/i
  );
  assert.match(
    form,
    /approval is recorded against the configuration fingerprint shown[\s\S]*If that configuration changes, a new review and approval are[\s\S]*required\./
  );
});

test("only owners and admins receive the approval form with exact hash and statement version fields", async () => {
  const [page, panel, form] = await Promise.all([
    readSource("app", "(customer)", "activation", "page.tsx"),
    readSource(
      "components",
      "customer-activation-configuration-review.tsx"
    ),
    readSource("components", "customer-activation-approval-form.tsx")
  ]);

  assert.match(
    page,
    /const canApproveActivation = current\.role === "owner" \|\| current\.role === "admin"/
  );
  assert.match(
    page,
    /<CustomerActivationApprovalPanel[\s\S]*canApprove=\{canApproveActivation\}/
  );
  assert.match(
    panel,
    /canApprove \? \([\s\S]*<CustomerActivationApprovalForm[\s\S]*configurationHash=\{context\.configuration_hash\}/
  );
  assert.match(
    panel,
    /An organization owner or admin must approve and authorize activation\./
  );

  assert.match(
    form,
    /name="activation_id" value=\{activationId\}/
  );
  assert.match(
    form,
    /name="configuration_hash" value=\{configurationHash\}/
  );
  assert.match(
    form,
    /name="statement_version"[\s\S]*value=\{CUSTOMER_ACTIVATION_STATEMENT_VERSION\}/
  );
  assert.match(form, /name="authorization"[\s\S]*value="accepted"[\s\S]*required/);
});

test("activation presents customer review, testing, verification, approval, and go-live in order", async () => {
  const page = await readSource("app", "(customer)", "activation", "page.tsx");
  const titles = [
    ...page.matchAll(
      /<ActivationWorkflowStep[\s\S]*?\btitle="([^"]+)"/g
    )
  ].map((match) => match[1]);
  const reviewIndex = titles.indexOf("Customer review");

  assert.ok(reviewIndex >= 0, "Customer review step must be present");
  assert.deepEqual(titles.slice(reviewIndex, reviewIndex + 5), [
    "Customer review",
    "Testing",
    "Internal verification",
    "Customer approval",
    "Go live"
  ]);
});

test("product routes and customer navigation both stay locked until the location is live", async () => {
  const [customerLayout, productLayout, shell] = await Promise.all([
    readSource("app", "(customer)", "layout.tsx"),
    readSource("app", "(customer)", "(product)", "layout.tsx"),
    readSource("components", "customer-shell.tsx")
  ]);

  assert.match(customerLayout, /isCustomerLocationLive/);
  assert.match(
    customerLayout,
    /isCustomerLocationLive\(\s*workspace\.current\.organizationId,\s*workspace\.current\.locationId\s*\)/
  );
  assert.match(
    customerLayout,
    /<CustomerShell[\s\S]*activationLive=\{activationLive\}/
  );

  assert.match(productLayout, /isCustomerLocationLive/);
  assert.match(
    productLayout,
    /isCustomerLocationLive\(current\.organizationId, current\.locationId\)/
  );
  assert.match(
    productLayout,
    /if \(!activationLive\) \{\s*redirect\("\/activation"\);\s*\}/
  );

  assert.match(
    shell,
    /const productUnlocked =\s*activationLive &&\s*\(access\.level === "active" \|\| access\.level === "past_due"\)/
  );
  assert.match(
    shell,
    /return \(!PRODUCT_ROUTES\.has\(item\.href\) \|\| productUnlocked\)/
  );
});

test("approval action validates the exact fingerprint and calls the approval RPC", async () => {
  const action = await readSource(
    "app",
    "actions",
    "activation-approval.ts"
  );

  assert.match(action, /\/\^\[0-9a-f\]\{64\}\$\/\.test\(configurationHash\)/);
  assert.match(
    action,
    /statementVersion !== CUSTOMER_ACTIVATION_STATEMENT_VERSION/
  );
  assert.match(
    action,
    /supabase\.rpc\("customer_approve_managed_activation", \{[\s\S]*target_activation_id: activationId,[\s\S]*expected_configuration_hash: configurationHash,[\s\S]*accepted_statement_version: statementVersion[\s\S]*\}\)/
  );
  assert.match(action, /revalidatePath\("\/activation"\)/);
  assert.match(action, /revalidatePath\("\/dashboard"\)/);
});
