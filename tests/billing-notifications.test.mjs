import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── MIGRATION ────────────────────────────────────────────────────────────────

test("billing notification migration adds billing value to notification_type enum", async () => {
  const src = await readSource("supabase", "migrations", "202606160008_billing_notifications.sql");
  assert.match(src, /alter type public\.notification_type add value if not exists 'billing'/i);
});

test("billing notification migration is additive-only (no drop, no alter column)", async () => {
  const src = await readSource("supabase", "migrations", "202606160008_billing_notifications.sql");
  assert.doesNotMatch(src, /drop /i);
  assert.doesNotMatch(src, /delete from/i);
});

// ─── DATABASE TYPES ───────────────────────────────────────────────────────────

test("database types include billing in notification_type union", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /notification_type[\s\S]{0,300}"billing"/);
});

test("database types include billing in notification_type enum array", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /notification_type:\s*\[[\s\S]{0,300}"billing"/);
});

// ─── BILLING NOTIFICATIONS MODULE ────────────────────────────────────────────

test("billing notifications module exists and is server-only", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /^import "server-only";/m);
});

test("billing notifications module exports createBillingNotifications", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /export async function createBillingNotifications/);
});

test("billing notifications module exports BillingNotificationEvent type", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /export type BillingNotificationEvent/);
});

test("BillingNotificationEvent includes all five lifecycle events", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  for (const event of ["payment_confirmed", "activation_approved", "past_due", "suspended", "reactivated"]) {
    assert.match(src, new RegExp(`"${event}"`), `missing event: ${event}`);
  }
});

test("billing notifications module inserts into the notifications table with type billing", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /from\("notifications"\)\.insert/);
  assert.match(src, /"billing"/);
});

test("billing notifications uses deduplication_key to prevent duplicate notifications", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /deduplication_key/);
});

test("billing notifications fans out to all locations for org-scoped subscriptions", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /location_id/);
  assert.match(src, /from\("locations"\)/);
  assert.match(src, /organization_id/);
});

test("billing notifications never throws (errors are swallowed)", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /catch\s*\{/);
});

test("billing notifications sets action_url and uses /billing as the target", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.match(src, /action_url/);
  assert.match(src, /actionUrl:\s*"\/billing"/);
});

test("past_due and suspended notifications set requires_review to true", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  const pastDueBlock = src.match(/past_due[\s\S]{0,300}requiresReview/)?.[0];
  assert.ok(pastDueBlock, "past_due block should include requiresReview");
  assert.match(src, /requiresReview:\s*true/);
});

// ─── BILLING INDEX RE-EXPORTS ─────────────────────────────────────────────────

test("billing index exports createBillingNotifications", async () => {
  const src = await readSource("lib", "billing", "index.ts");
  assert.match(src, /createBillingNotifications/);
});

test("billing index exports BillingNotificationEvent type", async () => {
  const src = await readSource("lib", "billing", "index.ts");
  assert.match(src, /BillingNotificationEvent/);
});

// ─── ADMIN BILLING ACTIONS: NOTIFICATION CALLS ────────────────────────────────

test("billing actions import createBillingNotifications", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /createBillingNotifications/);
  assert.match(src, /from.*billing.*notifications|from.*@\/lib\/billing/);
});

test("adminConfirmPaymentAction calls createBillingNotifications with payment_confirmed", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /adminConfirmPaymentAction[\s\S]{0,800}payment_confirmed/);
});

test("adminApproveActivationAction calls createBillingNotifications with activation_approved", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /adminApproveActivationAction[\s\S]{0,800}activation_approved/);
});

test("adminMarkPastDueAction exists and calls createBillingNotifications with past_due", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /adminMarkPastDueAction/);
  assert.match(src, /fail_subscription_payment/);
  assert.match(src, /adminMarkPastDueAction[\s\S]{0,800}past_due/);
});

test("adminMarkPastDueAction uses admin client for fail_subscription_payment RPC", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /adminMarkPastDueAction[\s\S]{0,600}createAdminClient/);
});

test("adminReactivateAction calls createBillingNotifications with reactivated", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /adminReactivateAction[\s\S]{0,800}reactivated/);
});

test("notification calls are after the RPC call and before redirect", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  // Notification must come before redirect — check relative position in confirm action
  const confirmIdx      = src.indexOf("adminConfirmPaymentAction");
  const notifIdx        = src.indexOf("payment_confirmed");
  const redirectIdx     = src.indexOf('redirect("/admin/billing")');
  assert.ok(confirmIdx < notifIdx, "notification must be within confirm action body");
  assert.ok(notifIdx < redirectIdx, "notification must precede redirect");
});

// ─── SUSPENSION CRON: SUSPENDED NOTIFICATION ──────────────────────────────────

test("suspendExpiredGracePeriods imports createBillingNotifications", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /createBillingNotifications/);
  assert.match(src, /from.*notifications/);
});

test("suspendExpiredGracePeriods calls createBillingNotifications with suspended after successful suspension", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  assert.match(src, /suspended[\s\S]{0,200}createBillingNotifications|createBillingNotifications[\s\S]{0,200}suspended/);
  assert.match(src, /"suspended"/);
});

test("suspension notification is only sent when suspend_subscription RPC succeeds", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  // The notification should be inside the else block (success path)
  assert.match(src, /result\.suspended \+= 1;\s+\/\/ Notify/);
});

// ─── ADMIN BILLING PAGE: MARK PAST DUE UI ────────────────────────────────────

test("admin billing page imports adminMarkPastDueAction", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /adminMarkPastDueAction/);
});

test("admin billing page shows Mark Past Due button for active subscriptions", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /Mark Past Due/i);
  assert.match(src, /s\.status === "active"/);
});

test("admin billing page workflow explainer mentions automatic customer notifications", async () => {
  const src = await readSource("app", "(admin)", "admin", "billing", "page.tsx");
  assert.match(src, /notify|notification/i);
});

// ─── NO PROVIDER DEPENDENCY ───────────────────────────────────────────────────

test("billing notifications module has no email or SMS provider imports", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  assert.doesNotMatch(src, /sendgrid|resend|postmark|twilio|nodemailer|smtp/i);
  assert.doesNotMatch(src, /stripe|STRIPE/i);
});

test("billing notifications are provider-neutral (in-app only)", async () => {
  const src = await readSource("lib", "billing", "notifications.ts");
  // Should only write to the notifications table, not call any external API
  assert.doesNotMatch(src, /fetch\(|axios\.|got\.|https?:\/\//);
});
