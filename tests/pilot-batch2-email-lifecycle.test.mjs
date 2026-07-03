import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// Multi-line inline param types (e.g. `function f(params: {\n ... \n})`) close
// with an unindented "}" before the function body even starts, which breaks
// naive `[\s\S]+?\n}` regexes. Slice to the next top-level export instead.
function extractFunction(src, name) {
  const start = src.indexOf(`export async function ${name}`);
  assert.ok(start > -1, `${name} not found`);
  const nextExport = src.indexOf("\nexport", start + 1);
  return nextExport > -1 ? src.slice(start, nextExport) : src.slice(start);
}

// ─── MIGRATION: NEW EMAIL TYPES + TEMPLATES ──────────────────────────────────

test("migration adds 4 new email_type enum values", async () => {
  const src = await readSource("supabase", "migrations", "202606160009_email_billing_lifecycle.sql");
  assert.match(src, /alter type public\.email_type add value if not exists 'payment_confirmed'/);
  assert.match(src, /alter type public\.email_type add value if not exists 'past_due'/);
  assert.match(src, /alter type public\.email_type add value if not exists 'suspended'/);
  assert.match(src, /alter type public\.email_type add value if not exists 'reactivated'/);
});

test("migration seeds a template row for each new email type", async () => {
  const src = await readSource("supabase", "migrations", "202606160009_email_billing_lifecycle.sql");
  for (const key of ["payment_confirmed", "past_due", "suspended", "reactivated"]) {
    assert.match(src, new RegExp(`'${key}', 1, '${key}'`));
  }
});

// ─── EMAIL TYPE / DATABASE TYPE SYNC ──────────────────────────────────────────

test("EmailType union includes the 4 new billing literals", async () => {
  const src = await readSource("lib", "email", "types.ts");
  assert.match(src, /"payment_confirmed"/);
  assert.match(src, /"past_due"/);
  assert.match(src, /"suspended"/);
  assert.match(src, /"reactivated"/);
});

test("database.types.ts email_type enum includes the 4 new literals", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  const enumLine = src.match(/email_type: "organization_invitation"[^\n]+/)?.[0] ?? "";
  assert.ok(enumLine.length > 0, "email_type Enums line not found");
  assert.match(enumLine, /"payment_confirmed"/);
  assert.match(enumLine, /"past_due"/);
  assert.match(enumLine, /"suspended"/);
  assert.match(enumLine, /"reactivated"/);
});

// ─── NEW SENDER FUNCTIONS ─────────────────────────────────────────────────────

test("senders.ts exports sendPaymentConfirmed enqueuing payment_confirmed", async () => {
  const src = await readSource("lib", "email", "senders.ts");
  const fn = extractFunction(src, "sendPaymentConfirmed");
  assert.match(fn, /emailType:\s+"payment_confirmed"/);
  assert.match(fn, /templateKey:\s+"payment_confirmed"/);
});

test("senders.ts exports sendPaymentPastDue enqueuing past_due", async () => {
  const src = await readSource("lib", "email", "senders.ts");
  const fn = extractFunction(src, "sendPaymentPastDue");
  assert.match(fn, /emailType:\s+"past_due"/);
  assert.match(fn, /templateKey:\s+"past_due"/);
});

test("senders.ts exports sendSubscriptionSuspended enqueuing suspended", async () => {
  const src = await readSource("lib", "email", "senders.ts");
  const fn = extractFunction(src, "sendSubscriptionSuspended");
  assert.match(fn, /emailType:\s+"suspended"/);
  assert.match(fn, /templateKey:\s+"suspended"/);
});

test("senders.ts exports sendSubscriptionReactivated enqueuing reactivated", async () => {
  const src = await readSource("lib", "email", "senders.ts");
  const fn = extractFunction(src, "sendSubscriptionReactivated");
  assert.match(fn, /emailType:\s+"reactivated"/);
  assert.match(fn, /templateKey:\s+"reactivated"/);
});

// ─── PROFILE LIFECYCLE WIRING ─────────────────────────────────────────────────

test("profileEditorAction submit branch calls notifyProfileReviewRequested", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  assert.match(src, /notifyProfileReviewRequested/);
  const submitBranch = src.match(/if \(intent === "submit"\)[\s\S]+?redirect\("\/business-ai-profile\?success=submitted"\);/)?.[0] ?? "";
  assert.ok(submitBranch.length > 0, "submit branch not found");
  assert.match(submitBranch, /notifyProfileReviewRequested/);
});

test("reviewProfileAction approve branch calls notifyActivationApproved", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  const approveBranch = src.match(/if \(intent === "approve"\)[\s\S]+?redirect\("\/admin\/business-profiles\?success=approved"\);/)?.[0] ?? "";
  assert.ok(approveBranch.length > 0, "approve branch not found");
  assert.match(approveBranch, /notifyActivationApproved\(revisionId\)/);
});

test("reviewProfileAction reject branch calls notifyActivationRejected with reason", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  const rejectBranch = src.match(/else if \(intent === "reject"\)[\s\S]+?redirect\("\/admin\/business-profiles\?success=rejected"\);/)?.[0] ?? "";
  assert.ok(rejectBranch.length > 0, "reject branch not found");
  assert.match(rejectBranch, /notifyActivationRejected\(revisionId, reason\)/);
});

test("lib/profile/lifecycle-emails.ts sends the correct sender per event", async () => {
  const src = await readSource("lib", "profile", "lifecycle-emails.ts");
  assert.match(src, /sendProfileReviewRequested/);
  assert.match(src, /sendActivationApproved/);
  assert.match(src, /sendActivationRejected/);
});

test("notify functions in lifecycle-emails.ts never throw (wrapped in try/catch)", async () => {
  const src = await readSource("lib", "profile", "lifecycle-emails.ts");
  const fnNames = ["notifyProfileReviewRequested", "notifyActivationApproved", "notifyActivationRejected"];
  for (const name of fnNames) {
    const fn = extractFunction(src, name);
    assert.match(fn, /try\s*{/);
    assert.match(fn, /catch\s*{/);
  }
});

// ─── BILLING LIFECYCLE WIRING ─────────────────────────────────────────────────

test("adminConfirmPaymentAction calls createBillingEmails with payment_confirmed", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  const fn = src.match(/export async function adminConfirmPaymentAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.ok(fn.length > 0, "adminConfirmPaymentAction not found");
  assert.match(fn, /createBillingEmails\(subscriptionId, "payment_confirmed"\)/);
});

test("adminApproveActivationAction calls createBillingEmails with activation_approved", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  const fn = src.match(/export async function adminApproveActivationAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.ok(fn.length > 0, "adminApproveActivationAction not found");
  assert.match(fn, /createBillingEmails\(subscriptionId, "activation_approved"\)/);
});

test("adminMarkPastDueAction calls createBillingEmails with past_due", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  const fn = src.match(/export async function adminMarkPastDueAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.ok(fn.length > 0, "adminMarkPastDueAction not found");
  assert.match(fn, /createBillingEmails\(subscriptionId, "past_due"\)/);
});

test("adminReactivateAction calls createBillingEmails with reactivated", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  const fn = src.match(/export async function adminReactivateAction[\s\S]+?\n}/)?.[0] ?? "";
  assert.ok(fn.length > 0, "adminReactivateAction not found");
  assert.match(fn, /createBillingEmails\(subscriptionId, "reactivated"\)/);
});

test("existing createBillingNotifications calls remain intact in billing.ts", async () => {
  const src = await readSource("app", "actions", "billing.ts");
  assert.match(src, /createBillingNotifications\(subscriptionId, "payment_confirmed"\)/);
  assert.match(src, /createBillingNotifications\(subscriptionId, "activation_approved"\)/);
  assert.match(src, /createBillingNotifications\(subscriptionId, "past_due"\)/);
  assert.match(src, /createBillingNotifications\(subscriptionId, "reactivated"\)/);
});

test("suspendExpiredGracePeriods calls createBillingEmails with suspended", async () => {
  const src = await readSource("lib", "billing", "subscriptions.ts");
  const fn = src.match(/export async function suspendExpiredGracePeriods[\s\S]+?\n}/)?.[0] ?? "";
  assert.ok(fn.length > 0, "suspendExpiredGracePeriods not found");
  assert.match(fn, /createBillingNotifications\(row\.subscription_id, "suspended"\)/);
  assert.match(fn, /createBillingEmails\(row\.subscription_id, "suspended"\)/);
});

test("createBillingEmails dispatches the correct sender per billing event", async () => {
  const src = await readSource("lib", "billing", "email-notifications.ts");
  assert.match(src, /case "payment_confirmed":[\s\S]{0,80}sendPaymentConfirmed/);
  assert.match(src, /case "activation_approved":[\s\S]{0,120}sendActivationApproved/);
  assert.match(src, /case "past_due":[\s\S]{0,80}sendPaymentPastDue/);
  assert.match(src, /case "suspended":[\s\S]{0,80}sendSubscriptionSuspended/);
  assert.match(src, /case "reactivated":[\s\S]{0,80}sendSubscriptionReactivated/);
});

test("createBillingEmails never throws (wrapped in top-level try/catch)", async () => {
  const src = await readSource("lib", "billing", "email-notifications.ts");
  assert.match(src, /export async function createBillingEmails[\s\S]*?try\s*{/);
  assert.match(src, /}\s*catch\s*{\s*\/\/[\s\S]*?\n}/);
});

// ─── SUPPORT TICKET WIRING ────────────────────────────────────────────────────

test("createSupportTicketAction inserts a support ticket then calls sendSupportAcknowledgement", async () => {
  const src = await readSource("app", "actions", "support.ts");
  assert.match(src, /\.from\("support_tickets"\)/);
  assert.match(src, /\.insert\(/);
  assert.match(src, /sendSupportAcknowledgement/);
  const insertIdx = src.indexOf(".insert(");
  const sendIdx = src.indexOf("sendSupportAcknowledgement(");
  assert.ok(insertIdx > -1 && sendIdx > -1 && insertIdx < sendIdx, "ticket must be inserted before the acknowledgement email is sent");
});

test("createSupportTicketAction wraps email send in try/catch so it never blocks ticket creation", async () => {
  const src = await readSource("app", "actions", "support.ts");
  const sendBlock = src.match(/try\s*{[\s\S]*?sendSupportAcknowledgement[\s\S]*?}\s*catch\s*{/)?.[0] ?? "";
  assert.ok(sendBlock.length > 0, "sendSupportAcknowledgement is not wrapped in try/catch");
});

test("support ticket insert uses requester_user_id = auth user (matches RLS policy)", async () => {
  const src = await readSource("app", "actions", "support.ts");
  assert.match(src, /requester_user_id:\s*user\.id/);
});

// ─── RECIPIENT RESOLUTION ─────────────────────────────────────────────────────

test("getOrganizationRecipient prefers billing_email then falls back to active owner", async () => {
  const src = await readSource("lib", "email", "recipients.ts");
  assert.match(src, /billing_email/);
  assert.match(src, /role", "owner"/);
  assert.match(src, /status", "active"/);
});

test("getProfileReviewRecipient resolves a platform_admin or operations user", async () => {
  const src = await readSource("lib", "email", "recipients.ts");
  assert.match(src, /user_platform_roles/);
  assert.match(src, /platform_admin/);
  assert.match(src, /operations/);
});

// ─── APP URL HELPER ────────────────────────────────────────────────────────────

test("buildAppUrl falls back gracefully when NEXT_PUBLIC_APP_URL is unset", async () => {
  const src = await readSource("lib", "email", "links.ts");
  assert.match(src, /process\.env\.NEXT_PUBLIC_APP_URL/);
  assert.match(src, /\?\?\s*""/);
});
