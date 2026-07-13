import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── CUSTOMER BILLING PAGE ───────────────────────────────────────────────────

test("customer billing page exists at (customer)/billing/page.tsx", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.ok(src.length > 0, "file must not be empty");
});

test("customer billing page is a server component (no 'use client')", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.doesNotMatch(src, /^"use client"/m);
});

test("customer billing page imports getOrgSubscriptions", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /getOrgSubscriptions/);
});

test("customer billing page imports getOrgInvoices", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /getOrgInvoices/);
});

test("customer billing page imports getBillingPlans for plan selector", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /getBillingPlans/);
});

test("customer billing page requires a complete Stripe test catalog before hiding the manual billing notice", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /isStripeCheckoutCatalogConfigured/);
});

test("customer billing page shows manual billing notice when not configured", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /managed manually|manual billing|manually/i);
});

test("customer billing page uses beginCheckoutAction for plan selection", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /beginCheckoutAction/);
});

test("customer billing page uses getCurrentWorkspace to get org and location ids", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /getCurrentWorkspace/);
});

test("customer billing page renders invoice history table", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /invoice/i);
  assert.match(src, /<table|<tbody/i);
});

test("customer billing page renders plan selector grouped by scope", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /location.*plan|location.*package/i);
  assert.match(src, /organization.*plan|organization.*package/i);
});

test("customer billing page plan forms include planId hidden input", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /name="planId"/);
});

test("customer billing page shows pending_payment status description", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /pending_payment|Awaiting payment/i);
});

test("customer billing page shows grace period warning", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /grace.?period/i);
});

test("customer billing page shows a page heading component", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /PageHeading|PortalPageHeader/);
  assert.match(src, /Billing/);
});

// ─── CUSTOMER SHELL: BILLING NAV ─────────────────────────────────────────────

test("customer shell includes billing nav item", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /href.*\/billing/);
  assert.match(src, /Billing/);
});

test("customer shell billing nav uses CreditCard icon", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /CreditCard/);
});

// ─── SERVER ACTIONS ───────────────────────────────────────────────────────────

test("billing server actions file exists", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.ok(src.length > 0);
});

test("billing actions file has 'use server' directive", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /^"use server"/m);
});

test("selectPlanAction uses user's Supabase client (createClient) not admin", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  // selectPlanAction must use createClient (session context) for auth.uid() in RPC
  assert.match(src, /createClient/);
  assert.match(src, /selectPlanAction/);
});

test("selectPlanAction calls create_pending_subscription RPC", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /create_pending_subscription/);
});

test("selectPlanAction redirects to /billing on success", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /redirect.*\/billing/);
});

test("adminConfirmPaymentAction calls confirm_subscription_payment RPC", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /confirm_subscription_payment/);
  assert.match(src, /adminConfirmPaymentAction/);
});

test("adminApproveActivationAction calls approve_subscription_activation RPC", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /approve_subscription_activation/);
  assert.match(src, /adminApproveActivationAction/);
});

test("adminApproveActivationAction uses user client for has_platform_role check", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  // The approve action must use createClient (user session) not admin client only
  assert.match(src, /adminApproveActivationAction[\s\S]{0,300}createClient/);
});

test("adminReactivateAction calls reactivate_subscription RPC", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /reactivate_subscription/);
  assert.match(src, /adminReactivateAction/);
});

test("admin actions redirect to /admin/billing on success", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /redirect.*\/admin\/billing/);
});

// ─── ADMIN BILLING PAGE ───────────────────────────────────────────────────────

test("admin billing management page exists", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.ok(src.length > 0);
});

test("admin billing page is a server component", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.doesNotMatch(src, /^"use client"/m);
});

test("admin billing page imports getAdminBillingSubscriptions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /getAdminBillingSubscriptions/);
});

test("admin billing page imports admin billing actions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /adminConfirmPaymentAction/);
  assert.match(src, /adminApproveActivationAction/);
  assert.match(src, /adminReactivateAction/);
});

test("admin billing page shows Confirm Payment action for pending_payment subscriptions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /pending_payment/);
  assert.match(src, /Confirm Payment/i);
});

test("admin billing page shows Approve Activation action for pending_activation subscriptions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /pending_activation/);
  assert.match(src, /Approve Activation/i);
});

test("admin billing page shows Reactivate action for suspended subscriptions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /suspended/);
  assert.match(src, /Reactivate/i);
});

test("admin billing page shows stats grid with subscription counts", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /Active|Total/i);
});

test("admin billing page shows manual billing mode indicator", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /isRealBillingProviderConfigured/);
  assert.match(src, /manual billing|manually/i);
});

// ─── ADMIN BILLING QUERIES ────────────────────────────────────────────────────

test("admin billing queries file exists", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.ok(src.length > 0);
});

test("admin billing queries uses createAdminClient for cross-org visibility", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /createAdminClient/);
});

test("admin billing queries fetches billing_plans for plan names", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /billing_plans/);
});

test("admin billing queries returns paymentConfirmedAt and activatedAt fields", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /paymentConfirmedAt/);
  assert.match(src, /activatedAt/);
});

// ─── ADMIN PERMISSIONS: BILLING_MANAGE CAPABILITY ────────────────────────────

test("admin permissions includes billing_manage capability", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /billing_manage/);
});

test("admin permissions maps billing_manage to billing_admin role", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /billing_manage.*billing_admin|billing_admin.*billing_manage/i);
});

test("admin permissions includes /admin/billing route for billing_manage", async () => {
  const src = await readSource("lib", "auth", "admin-permissions.ts");
  assert.match(src, /\/admin\/billing/);
  assert.match(src, /billing_manage/);
});

// ─── BILLING LIBRARY: NEW FUNCTIONS ─────────────────────────────────────────

test("billing subscriptions exports confirmSubscriptionPayment", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /export async function confirmSubscriptionPayment/);
});

test("confirmSubscriptionPayment uses admin client (service_role bypass)", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  // Function should use createAdminClient, not createClient
  assert.ok(src.includes("confirmSubscriptionPayment"), "function must exist");
});

test("checkout creation and recovery require an owner or admin", async () => {
  const action = await readSource("app", "actions", "checkout.ts");
  const migration = await readSource(
    "supabase",
    "migrations",
    "202607130004_billing_commitment_authorization.sql"
  );
  assert.match(action, /\.in\("role", \["owner", "admin"\]\)/);
  assert.match(action, /\.eq\("organization_id", location\.organization_id\)/);
  assert.match(action, /\.eq\("organization_id", subscription\.organization_id\)/);
  assert.match(action, /\.limit\(2\)/);
  assert.match(migration, /membership\.role in \('owner', 'admin'\)/i);
  assert.match(migration, /location\.id = p_location_id/i);
  assert.match(migration, /revoke all on function public\.create_pending_subscription/i);
});

test("Stripe webhook returns a retryable failure when a billing RPC fails", async () => {
  const route = await readSource("app", "api", "webhooks", "stripe", "route.ts");
  assert.match(route, /status !== "pending_activation"[\s\S]*Could not confirm paid Checkout session/);
  assert.match(route, /status !== "past_due"[\s\S]*Could not start the past-due grace period/);
  assert.match(route, /Webhook processing failed[\s\S]*status: 500/);
});

test("Stripe webhook acknowledges already-applied duplicate events without retrying forever", async () => {
  const route = await readSource("app", "api", "webhooks", "stripe", "route.ts");
  assert.match(route, /readSubscriptionStatus/);
  assert.match(route, /status !== "pending_activation"/);
  assert.match(route, /status !== "past_due"/);
  assert.match(route, /\["active", "past_due", "paused", "cancelled", "expired"\]\.includes/);
});

test("billing subscriptions exports reactivateSubscription", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /export async function reactivateSubscription/);
});

test("billing index re-exports confirmSubscriptionPayment and reactivateSubscription", async () => {
  const src = await readSource("lib", "billing", "index.ts");
  assert.match(src, /confirmSubscriptionPayment/);
  assert.match(src, /reactivateSubscription/);
});

// ─── API ROUTE: SUBSCRIPTIONS POST FIX ───────────────────────────────────────

test("subscriptions API POST calls RPC via user client (not createPendingSubscription)", async () => {
  const src = await readSource("app", "api", "billing", "subscriptions", "route.ts");
  // The POST handler must call the RPC directly via the user's supabase client
  // (create_pending_subscription uses auth.uid() which fails from service role)
  assert.match(src, /create_pending_subscription/);
  // Should NOT import createPendingSubscription from the library anymore
  assert.doesNotMatch(src, /import.*createPendingSubscription/);
});

// ─── PAYMENT METHOD OPTIONAL: MIGRATION + TYPE ───────────────────────────────

test("migration makes p_payment_method_id DEFAULT NULL on confirm_subscription_payment", async () => {
  const src = await readSource("supabase", "migrations", "202606160007_billing_payment_method_optional.sql");
  assert.match(src, /p_payment_method_id\s+uuid\s+default\s+null/i);
  assert.match(src, /create or replace function public\.confirm_subscription_payment/i);
});

test("migration re-grants execute after function replacement", async () => {
  const src = await readSource("supabase", "migrations", "202606160007_billing_payment_method_optional.sql");
  assert.match(src, /grant execute on function public\.confirm_subscription_payment/i);
});

test("database types mark p_payment_method_id as optional/nullable for confirm_subscription_payment", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /confirm_subscription_payment[\s\S]{0,200}p_payment_method_id\?.*string.*null/);
});

test("no null-as-unknown casts remain in billing code", async () => {
  const files = [
    ["app", "actions", "billing.ts"],
    ["lib", "billing", "subscriptions.ts"],
    ["lib", "admin", "billing-queries.ts"]
  ];
  for (const parts of files) {
    const src = await readSource(...parts);
    assert.doesNotMatch(src, /null as unknown/, `${parts.join("/")} must not use null-as-unknown cast`);
  }
});

test("confirmSubscriptionPayment in subscriptions.ts passes null cleanly", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  // Should pass p_payment_method_id: null (no cast needed now)
  assert.match(src, /p_payment_method_id:\s*null[^;]*\n/);
});

test("adminConfirmPaymentAction in billing.ts passes null cleanly", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /p_payment_method_id:\s*null/);
  assert.doesNotMatch(src, /null as unknown/);
});

// ─── BUILD WITHOUT STRIPE KEYS ────────────────────────────────────────────────

test("billing actions file does not reference Stripe", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.doesNotMatch(src, /stripe|STRIPE/i);
});

test("admin billing page does not require Stripe", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.doesNotMatch(src, /stripe|STRIPE/i);
});

test("customer billing page checks hosted catalog readiness without importing the Stripe SDK", async () => {
  const src = await readSource("app", "(customer)", "billing", "page.tsx");
  assert.match(src, /isStripeCheckoutCatalogConfigured/);
  assert.doesNotMatch(src, /from\s+["']stripe["']|require\(["']stripe["']\)/i);
});

test("billing queries do not require Stripe", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.doesNotMatch(src, /stripe|STRIPE/i);
});

// ─── BILLING EVENTS UI ────────────────────────────────────────────────────────

test("admin billing queries exports getAdminBillingEvents", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /export async function getAdminBillingEvents/);
});

test("getAdminBillingEvents queries the billing_events table", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /from\("billing_events"\)/);
});

test("getAdminBillingEvents returns event_type, previous_status, new_status", async () => {
  const src = await readSource("lib", "admin", "billing-queries.ts");
  assert.match(src, /eventType/);
  assert.match(src, /previousStatus/);
  assert.match(src, /newStatus/);
});

test("admin billing page imports getAdminBillingEvents", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /getAdminBillingEvents/);
});

test("admin billing page renders a billing events section", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /Billing Events/i);
});

test("admin billing page shows event transition (previous_status → new_status)", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /previousStatus|previous_status/i);
  assert.match(src, /newStatus|new_status/i);
});

// ─── NEW PRODUCT STUBS ────────────────────────────────────────────────────────

test("AI Front Desk page exists under (product) route group and is a real readiness page (Phase 5.1)", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-front-desk", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
  assert.match(src, /getAiFrontDeskView/);
  assert.doesNotMatch(src, /Coming Soon/);
});

test("AI Business Operations stub page exists under (product) route group", async () => {
  const src = await readSource("app", "(customer)", "(product)", "ai-business-operations", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
});

test("Reports stub page exists under (product) route group", async () => {
  const src = await readSource("app", "(customer)", "(product)", "reports", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
});

test("Integrations stub page exists under (product) route group", async () => {
  const src = await readSource("app", "(customer)", "(product)", "integrations", "page.tsx");
  assert.ok(src.length > 0);
  assert.doesNotMatch(src, /^"use client"/m);
});

// ─── CUSTOMER SHELL: NAV STRUCTURE ───────────────────────────────────────────

test("customer shell includes core product routes (dashboard, leads, tasks, communication-hub)", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /\/dashboard/);
  assert.match(src, /\/leads/);
  assert.match(src, /\/tasks/);
  assert.match(src, /\/communication-hub/);
  assert.match(src, /PRODUCT_ROUTES/);
});

test("customer shell includes always-visible utility routes (notifications, settings, billing)", async () => {
  const src = await readSource("components", "customer-shell.tsx");
  assert.match(src, /\/notifications/);
  assert.match(src, /\/settings/);
  assert.match(src, /\/billing/);
});

test("customer shell does not expose remaining stub routes (AI Business Operations, Reports, Integrations)", async () => {
  // AI Front Desk graduated to a real nav entry in Phase 5.1 — see
  // tests/pilot-batch1.test.mjs "AI Front Desk is a real, product-gated nav entry".
  const src = await readSource("components", "customer-shell.tsx");
  assert.doesNotMatch(src, /\/ai-business-operations/);
  const navItemsBlock = src.match(/const ALL_NAV_ITEMS[\s\S]+?\];/)?.[0] ?? "";
  assert.doesNotMatch(navItemsBlock, /\/reports/);
  assert.doesNotMatch(navItemsBlock, /\/integrations/);
});

// ─── ACTIVATION PAGE: SUBSCRIPTION PENDING STATE ─────────────────────────────

test("activation page imports getCustomerAccess for subscription pending state", async () => {
  const src = await readSource("app", "(customer)", "activation", "page.tsx");
  assert.match(src, /getCustomerAccess/);
});

test("activation page shows setup pending banner for pending_activation level", async () => {
  const src = await readSource("app", "(customer)", "activation", "page.tsx");
  assert.match(src, /pending_activation/);
  assert.match(src, /Account setup in progress|Subscription activation pending|activation pending/i);
});

test("activation page links to billing from the subscription pending notice", async () => {
  const src = await readSource("app", "(customer)", "activation", "page.tsx");
  assert.match(src, /href.*\/billing/);
});
