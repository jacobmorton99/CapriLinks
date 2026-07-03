import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

function extractFunction(src, name) {
  const start = src.indexOf(`export async function ${name}`);
  assert.ok(start > -1, `${name} not found`);
  const nextExport = src.indexOf("\nexport", start + 1);
  return nextExport > -1 ? src.slice(start, nextExport) : src.slice(start);
}

// ─── MIGRATION: NEW READ RPCs ─────────────────────────────────────────────────

test("migration adds list_organization_invitations gated by invite_users capability", async () => {
  const src = await readSource("supabase", "migrations", "202606160010_organization_invitation_management.sql");
  assert.match(src, /create or replace function public\.list_organization_invitations/);
  assert.match(src, /has_organization_capability\(target_organization_id, null, 'invite_users'\)/);
  assert.match(src, /from public\.organization_invitations invitation/);
  assert.match(src, /where invitation\.organization_id = target_organization_id/);
});

test("migration adds list_organization_member_identities gated by org membership", async () => {
  const src = await readSource("supabase", "migrations", "202606160010_organization_invitation_management.sql");
  assert.match(src, /create or replace function public\.list_organization_member_identities/);
  assert.match(src, /is_org_member\(target_organization_id\)/);
  assert.match(src, /left join public\.user_profiles profile on profile\.id = membership\.user_id/);
  assert.match(src, /where membership\.organization_id = target_organization_id/);
});

test("new RPCs are security definer, revoked from anon, granted to authenticated", async () => {
  const src = await readSource("supabase", "migrations", "202606160010_organization_invitation_management.sql");
  const definerCount = src.match(/security definer/g) ?? [];
  assert.ok(definerCount.length >= 2, "both new functions must be security definer");
  assert.match(src, /revoke all on function public\.list_organization_invitations\(uuid\) from public, anon/);
  assert.match(src, /revoke all on function public\.list_organization_member_identities\(uuid\) from public, anon/);
  assert.match(src, /grant execute on function public\.list_organization_invitations\(uuid\) to authenticated, service_role/);
  assert.match(src, /grant execute on function public\.list_organization_member_identities\(uuid\) to authenticated, service_role/);
});

test("database.types.ts declares both new RPC functions", async () => {
  const src = await readSource("lib", "supabase", "database.types.ts");
  assert.match(src, /list_organization_invitations:\s*\{/);
  assert.match(src, /list_organization_member_identities:\s*\{/);
});

// ─── SERVER ACTIONS: INVITE / REVOKE / ACCEPT ─────────────────────────────────

test("invitations actions module is a server action file", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  assert.match(src, /^"use server";/m);
});

test("inviteTeamMemberAction enforces canInviteUsers before creating an invitation", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  assert.match(fn, /canInviteUsers\(workspace\.role\)/);
  const capabilityIdx = fn.indexOf("canInviteUsers(workspace.role)");
  const rpcIdx = fn.indexOf('rpc("create_organization_invitation"');
  assert.ok(capabilityIdx > -1 && rpcIdx > -1 && capabilityIdx < rpcIdx, "capability check must precede invitation creation");
});

test("inviteTeamMemberAction generates a random token and stores only its sha256 hash", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  assert.match(fn, /randomBytes\(32\)\.toString\("hex"\)/);
  assert.match(fn, /createHash\("sha256"\)\.update\(rawToken\)\.digest\("hex"\)/);
  assert.match(fn, /invitation_token_hash:\s*tokenHash/);
  assert.doesNotMatch(fn, /invitation_token_hash:\s*rawToken/);
});

test("inviteTeamMemberAction requires at least one location for manager/staff roles", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  assert.match(fn, /role === "manager" \|\| role === "staff"\)\s*&&\s*locationIds\.length === 0/);
});

test("inviteTeamMemberAction maps duplicate-invitation unique violations to a friendly message", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  assert.match(fn, /error\.code === "23505"/);
  assert.match(fn, /already exists/i);
});

test("inviteTeamMemberAction wraps the invitation email send in try/catch", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  const sendBlock = fn.match(/try\s*{[\s\S]*?sendOrganizationInvitation[\s\S]*?}\s*catch\s*{/)?.[0] ?? "";
  assert.ok(sendBlock.length > 0, "sendOrganizationInvitation is not wrapped in try/catch");
});

test("inviteTeamMemberAction creates the invitation before sending the email (DB state never depends on email)", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "inviteTeamMemberAction");
  const rpcIdx = fn.indexOf('rpc("create_organization_invitation"');
  const sendIdx = fn.indexOf("sendOrganizationInvitation(");
  assert.ok(rpcIdx > -1 && sendIdx > -1 && rpcIdx < sendIdx);
});

test("revokeInvitationAction calls revoke_organization_invitation", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "revokeInvitationAction");
  assert.match(fn, /rpc\("revoke_organization_invitation"/);
});

test("acceptInvitationAction requires authentication before calling accept_organization_invitation", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "acceptInvitationAction");
  const authIdx = fn.indexOf("if (!user)");
  const rpcIdx = fn.indexOf('rpc("accept_organization_invitation"');
  assert.ok(authIdx > -1 && rpcIdx > -1 && authIdx < rpcIdx, "auth check must precede acceptance RPC");
});

test("acceptInvitationAction passes only the raw token — the caller cannot supply an organization_id to spoof tenant scope", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  const fn = extractFunction(src, "acceptInvitationAction");
  assert.match(fn, /rpc\("accept_organization_invitation", \{ invitation_token: token \}\)/);
  assert.doesNotMatch(fn, /organization_id/);
});

test("accept_organization_invitation resolves the invitation by token hash and verifies the authenticated user's email (cannot accept another org's invitation by guessing org id)", async () => {
  const src = await readSource("supabase", "migrations", "202606140001_portal_data_authorization_hardening.sql");
  const fn = src.match(/create or replace function public\.accept_organization_invitation[\s\S]+?\$\$;/)?.[0] ?? "";
  assert.ok(fn.length > 0, "accept_organization_invitation not found");
  assert.match(fn, /where candidate\.token_hash = encode\(extensions\.digest\(invitation_token, 'sha256'\), 'hex'\)/);
  assert.match(fn, /accepting_email is null or accepting_email <> invitation\.email/);
});

// ─── SETTINGS DATA LAYER ──────────────────────────────────────────────────────

test("getSettingsData fetches member identities via list_organization_member_identities", async () => {
  const src = await readSource("lib", "portal", "settings.ts");
  assert.match(src, /rpc\("list_organization_member_identities"/);
});

test("getSettingsData only requests invitations for users with invite_users capability", async () => {
  const src = await readSource("lib", "portal", "settings.ts");
  assert.match(src, /canInviteUsers\(workspace\.role\)\s*\n?\s*\?\s*await supabase\.rpc\("list_organization_invitations"/);
});

test("getSettingsData exposes canInvite and invitations on the returned data", async () => {
  const src = await readSource("lib", "portal", "settings.ts");
  assert.match(src, /canInvite:\s*canInviteUsers\(workspace\.role\)/);
  assert.match(src, /invitations:\s*invitationsResult\.data/);
});

// ─── SETTINGS PAGE: REAL IDENTITY, NOT RAW UUID ───────────────────────────────

test("Settings page renders member full_name/email instead of a truncated user_id", async () => {
  const src = await readSource("app", "(customer)", "(product)", "settings", "page.tsx");
  assert.match(src, /member\.full_name \?\? member\.email \?\? "Team member"/);
  assert.doesNotMatch(src, /user_id\.slice\(0, 8\)/);
});

test("Settings page shows the invite form and pending invitations only when canInvite is true", async () => {
  const src = await readSource("app", "(customer)", "(product)", "settings", "page.tsx");
  assert.match(src, /\{data\.canInvite && \(/);
  assert.match(src, /InviteTeamMemberForm/);
  assert.match(src, /RevokeInvitationButton/);
});

// ─── INVITE FORM: ROLE GATING ─────────────────────────────────────────────────

test("InviteTeamMemberForm restricts admin invitations to owners only", async () => {
  const src = await readSource("components", "team-management-forms.tsx");
  assert.match(src, /currentRole === "owner" \? \["admin", "manager", "staff"\] : \["manager", "staff"\]/);
});

// ─── INVITATION REDEMPTION PAGE ────────────────────────────────────────────────

test("invitation page guides signed-out visitors to login/signup with a next redirect", async () => {
  const src = await readSource("app", "invitations", "[token]", "page.tsx");
  assert.match(src, /\/login\?next=\$\{encodeURIComponent\(returnTo\)\}/);
  assert.match(src, /\/signup\?next=\$\{encodeURIComponent\(returnTo\)\}/);
});

test("invitation page renders AcceptInvitationForm for signed-in users", async () => {
  const src = await readSource("app", "invitations", "[token]", "page.tsx");
  assert.match(src, /user \?\s*\(\s*<AcceptInvitationForm token=\{token\}/);
});

test("AcceptInvitationForm submits to acceptInvitationAction with the invitation token", async () => {
  const src = await readSource("components", "accept-invitation-form.tsx");
  assert.match(src, /acceptInvitationAction/);
  assert.match(src, /name="token" value=\{token\}/);
});

// ─── AUTH REDIRECT-BACK SUPPORT ────────────────────────────────────────────────

test("safeAuthNextPath allows invitation paths and rejects open redirects", async () => {
  const src = await readSource("lib", "auth", "safe-next-path.ts");
  assert.match(src, /INVITATION_NEXT_PATTERN = \/\^\\\/invitations\\\/\[0-9a-f\]\{64\}\$\//);
  assert.match(src, /!value\.startsWith\("\/"\) \|\| value\.startsWith\("\/\/"\)/);
});

test("login and signup pages sanitize the next query param before passing it to AuthCard", async () => {
  const [loginSrc, signupSrc] = await Promise.all([
    readSource("app", "login", "page.tsx"),
    readSource("app", "signup", "page.tsx")
  ]);
  assert.match(loginSrc, /safeAuthNextPath\(next\)/);
  assert.match(signupSrc, /safeAuthNextPath\(next\)/);
});

test("AuthCard redirects to the next path after successful login/signup", async () => {
  const src = await readSource("components", "auth-card.tsx");
  assert.match(src, /router\.push\(next \?\? "\/dashboard"\)/);
  assert.match(src, /router\.push\(next \?\? "\/onboarding"\)/);
});

test("auth callback route allows invitation redirect targets", async () => {
  const src = await readSource("app", "auth", "callback", "route.ts");
  assert.match(src, /invitationPathPattern = \/\^\\\/invitations\\\/\[0-9a-f\]\{64\}\$\//);
  assert.match(src, /invitationPathPattern\.test\(path\)/);
});

// ─── NO DUPLICATE EMAIL SYSTEM ────────────────────────────────────────────────

test("invitation email is sent through the existing sendOrganizationInvitation sender (no new email system)", async () => {
  const src = await readSource("app", "actions", "invitations.ts");
  assert.match(src, /from "@\/lib\/email\/senders"/);
  assert.match(src, /sendOrganizationInvitation/);
  assert.doesNotMatch(src, /sendgrid|resend|postmark|nodemailer|smtp/i);
});

test("sendOrganizationInvitation enqueues through the shared outbox (not a bespoke send path)", async () => {
  const src = await readSource("lib", "email", "senders.ts");
  const fn = extractFunction(src, "sendOrganizationInvitation");
  assert.match(fn, /enqueueEmail/);
});
