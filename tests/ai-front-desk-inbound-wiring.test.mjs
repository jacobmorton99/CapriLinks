import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migrationsDir = path.join(root, "supabase", "migrations");

async function readMigration(name) {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const file = files.find((f) => f.includes(name));
  assert.ok(file, `${name} migration must exist`);
  return readFile(path.join(migrationsDir, file), "utf8");
}

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── ENTITLEMENT/PROVISIONING FOUNDATION ─────────────────────────────────────

test("ai_front_desk_monthly entitlements_template grants both communication_hub and ai_front_desk", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  assert.match(sql, /entitlements_template = jsonb_build_object\('communication_hub', true, 'ai_front_desk', true\)/);
  assert.match(sql, /where plan_code = 'ai_front_desk_monthly'/);
});

test("activate_business_ai_profile no longer hardcodes communication_hub", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.activate_business_ai_profile"));
  assert.doesNotMatch(fnSrc, /'communication_hub',\s*\n\s*'active',/);
});

test("activate_business_ai_profile provisions one activated_services row per true entitlement key", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  assert.match(sql, /for entitlement_key, entitlement_value in\s*\n\s*select \* from jsonb_each\(coalesce\(target_subscription\.entitlements, '\{\}'::jsonb\)\)/);
  assert.match(sql, /continue when entitlement_value is distinct from 'true'::jsonb;/);
  assert.match(sql, /continue when not \(entitlement_key = any\(enum_range\(null::activated_service_type\)::text\[\]\)\);/);
  assert.match(sql, /entitlement_key::activated_service_type/);
});

test("activate_business_ai_profile still upserts on (location_id, service_type) conflict, unchanged", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  assert.match(sql, /on conflict \(location_id, service_type\) do update/);
});

test("activate_business_ai_profile keeps the same platform-operator/approval/audit-log checks", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  assert.match(sql, /is_platform_operator\(\)/);
  assert.match(sql, /Activation target must be approved/);
  assert.match(sql, /'profile\.activated'/);
});

test("foundation migration does not grant or activate ai_business_operations anywhere (mentions in explanatory comments are fine)", async () => {
  const sql = await readMigration("ai_front_desk_entitlement_foundation");
  assert.doesNotMatch(sql, /where plan_code = 'ai_business_operations/);
  assert.doesNotMatch(sql, /grant execute.*ai_business_operations/i);
  assert.doesNotMatch(sql, /entitlements_template = .*ai_business_operations/);
});

// ─── ingest_inbound_sms: is_consent_keyword, purely additive ─────────────────

test("ingest_inbound_sms computes is_consent_keyword from the same keyword list used for consent handling", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  assert.match(sql, /is_consent_keyword := normalized_keyword in \('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'START', 'UNSTOP'\);/);
});

test("ingest_inbound_sms returns is_consent_keyword in the non-duplicate result", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  assert.match(sql, /'notification_id', notification\.id, 'is_consent_keyword', is_consent_keyword\);/);
});

test("ingest_inbound_sms's existing notification/consent/message logic is unchanged", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  assert.match(sql, /if is_new_conversation and not is_consent_keyword then/);
  assert.match(sql, /'inbound_sms:' \|\| provider_event\.id/);
  assert.match(sql, /normalized_keyword in \('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'\) then/);
  assert.match(sql, /normalized_keyword in \('START', 'UNSTOP'\) then/);
});

test("ingest_inbound_sms keeps its signature and service_role-only grant", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  assert.match(sql, /create or replace function public\.ingest_inbound_sms\(/);
  assert.match(sql, /grant execute on function public\.ingest_inbound_sms\(text, text, text, text, text, text, text, text, jsonb\) to service_role;/);
});

// ─── queue_ai_sms_reply: safety gates ─────────────────────────────────────────

test("queue_ai_sms_reply requires the generating profile and revision (satisfies messages_ai_actor_profile_check)", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /if queue_ai_sms_reply\.business_ai_profile_id is null or queue_ai_sms_reply\.profile_revision_id is null then/);
  assert.match(fnSrc, /raise exception 'AI-authored replies require the generating profile and revision';/);
});

test("queue_ai_sms_reply inserts with sender_type='system' and actor_type='ai_agent'", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /'sms', 'outbound', 'system', 'ai_agent', trim\(message_body\)/);
});

test("queue_ai_sms_reply re-checks both communication_hub and ai_front_desk entitlements independently, never trusting the caller", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /has_active_communication_entitlement\(conversation\.location_id\)/);
  assert.match(fnSrc, /check_entitlement\(conversation\.organization_id, 'ai_front_desk', conversation\.location_id\)/);
});

test("queue_ai_sms_reply enforces the same consent check as human replies (can_send_communication)", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /can_send_communication\(identity\.id, 'transactional'\)/);
});

test("queue_ai_sms_reply enforces the same outbound-mode/test-allowlist/A2P gates as human replies", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /if outbound_mode = 'disabled' then raise exception 'SMS outbound is disabled'; end if;/);
  assert.match(fnSrc, /SMS recipient is not in the test allowlist/);
  assert.match(fnSrc, /SMS production outbound requires A2P approval/);
});

test("queue_ai_sms_reply is service-role only", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /if auth\.role\(\) <> 'service_role' then raise exception 'Service role required'; end if;/);
  assert.match(sql, /grant execute on function public\.queue_ai_sms_reply\(uuid, text, uuid, uuid, integer, text, text, text\[\]\) to service_role;/);
});

test("queue_ai_sms_reply enqueues through the same communication_outbox pipeline as every other outbound message", async () => {
  const sql = await readMigration("ai_front_desk_inbound_wiring");
  const fnSrc = sql.slice(sql.indexOf("create or replace function public.queue_ai_sms_reply"));
  assert.match(fnSrc, /'message\.send_requested'/);
});

test("database authority binds AI-authored messages to the exact active revision and Pro service", async () => {
  const sql = await readMigration("active_ai_message_revision_guard");
  assert.match(sql, /create trigger enforce_active_ai_message_revision/);
  assert.match(sql, /profile\.current_revision_id = revision\.id/);
  assert.match(sql, /activation\.active_profile_revision_id = revision\.id/);
  assert.match(sql, /service\.service_type = 'ai_front_desk'/);
  assert.match(sql, /service\.status = 'active'/);
  assert.match(sql, /public\.check_entitlement\([\s\S]*'ai_front_desk'/);
  assert.match(sql, /AI message provenance is immutable/);
  assert.match(sql, /AI-authored messages require the exact active profile revision and Pro service/);
});

// ─── TypeScript orchestration: routing decisions ─────────────────────────────

test("STOP/START bypasses AI before anything else, including the entitlement check", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const consentIdx = src.indexOf("if (params.isConsentKeyword)");
  const entitlementIdx = src.indexOf('rpc("check_entitlement"');
  assert.ok(consentIdx > -1 && entitlementIdx > -1, "consent check and entitlement check must both exist");
  assert.ok(consentIdx < entitlementIdx, "consent keyword check must run before the entitlement check");
  assert.match(src, /return \{ handled: false, reason: "consent_keyword" \};/);
});

test("Standard (non-entitled) locations never reach the answer engine", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const entitlementIdx = src.indexOf('rpc("check_entitlement"');
  const answerEngineIdx = src.indexOf("answerQuestionSafely(supabase");
  assert.ok(entitlementIdx > -1 && answerEngineIdx > -1);
  assert.ok(entitlementIdx < answerEngineIdx, "entitlement check must run before the answer engine is ever called");
  assert.match(src, /if \(entitlementError \|\| eligible !== true\) \{/);
  assert.match(src, /return \{ handled: false, reason: "not_entitled" \};/);
});

test("entitlement check targets the ai_front_desk package specifically", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  assert.match(src, /p_package: "ai_front_desk"/);
});

test("low-confidence/escalation/fallback results never queue an AI reply", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  assert.match(src, /const safeToSend = !result\.fallbackCategory && !result\.escalate;/);
  const guardIdx = src.indexOf("if (!safeToSend) {");
  const queueIdx = src.indexOf('rpc("queue_ai_sms_reply"');
  assert.ok(guardIdx > -1 && queueIdx > -1);
  assert.ok(guardIdx < queueIdx, "the safeToSend guard must be checked before queue_ai_sms_reply is ever called");
  assert.match(src, /reason: result\.escalate \? "escalated" : "fallback"/);
});

test("answer engine failures are caught and never break inbound SMS processing", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const tryIdx = src.indexOf("try {\n    result = await answerQuestionSafely");
  assert.ok(tryIdx > -1, "answer engine call must be wrapped in try/catch");
  assert.match(src, /reason: "answer_engine_error"/);
});

test("a missing active profile blocks the AI reply instead of using a merely approved candidate", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  assert.match(src, /if \(!profile\?\.current_revision_id\) \{/);
  assert.match(src, /reason: "no_active_profile"/);
  assert.doesNotMatch(src, /profile\?\.approved_revision_id/);
});

test("every AI routing decision is logged for admin review, regardless of outcome", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const logCalls = [...src.matchAll(/await logAiDecision\(/g)];
  assert.ok(logCalls.length >= 4, "logAiDecision should be called on the fallback/escalate, error, no-profile, and sent paths");
  assert.match(src, /action: "ai_front_desk\.inbound_decision"/);
});

test("logAiDecision failures are swallowed, never break the flow it's logging", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const fnSrc = src.slice(src.indexOf("async function logAiDecision"), src.indexOf("// Routes an inbound SMS"));
  assert.match(fnSrc, /catch \{/);
});

test("a safe, confident answer queues the AI reply with the generating profile/revision and confidence", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  const queueBlock = src.slice(src.indexOf('rpc("queue_ai_sms_reply"'), src.indexOf('rpc("queue_ai_sms_reply"') + 500);
  assert.match(queueBlock, /business_ai_profile_id: profile\.id/);
  assert.match(queueBlock, /profile_revision_id: profile\.current_revision_id/);
  assert.match(queueBlock, /confidence: result\.confidence/);
  assert.match(queueBlock, /outbound_mode: getSmsOutboundMode\(\)/);
  assert.match(queueBlock, /allowed_recipients: parseSmsTestAllowlist\(\)/);
});

// ─── Wiring into the real inbound pipeline, existing behavior preserved ──────

test("ingestInboundMessage still calls ingest_inbound_sms with the same arguments as before", async () => {
  const src = await readSource("lib", "communications", "service.ts");
  const startIdx = src.indexOf('rpc("ingest_inbound_sms"');
  const endIdx = src.indexOf("if (error) throw error;", startIdx);
  assert.ok(startIdx > -1 && endIdx > -1, "ingest_inbound_sms RPC call and error check must both exist");
  const rpcCall = src.slice(startIdx, endIdx);
  assert.match(rpcCall, /provider_key: command\.providerKey/);
  assert.match(rpcCall, /from_address: command\.fromAddress/);
  assert.match(rpcCall, /message_body: command\.body/);
});

test("ingestInboundMessage still returns the raw RPC data unchanged", async () => {
  const src = await readSource("lib", "communications", "service.ts");
  const fnSrc = src.slice(src.indexOf("export async function ingestInboundMessage"), src.indexOf("export async function ingestMissedCall"));
  assert.match(fnSrc, /return data;\s*\n\}/);
});

test("AI routing only runs for non-duplicate messages with a resolved conversation", async () => {
  const src = await readSource("lib", "communications", "service.ts");
  assert.match(src, /if \(result && result\.duplicate !== true && result\.conversation_id\) \{/);
});

test("AI routing failures in ingestInboundMessage are caught and never propagate to the webhook caller", async () => {
  const src = await readSource("lib", "communications", "service.ts");
  // Use the call site (with "await"), not the import statement, which also
  // contains the identifier "maybeAnswerInboundSmsWithAi" earlier in the file.
  const callIdx = src.indexOf("await maybeAnswerInboundSmsWithAi(admin");
  const tryIdx = src.lastIndexOf("try {", callIdx);
  const catchIdx = src.indexOf("} catch {", callIdx);
  assert.ok(callIdx > -1, "the AI routing call site must exist");
  assert.ok(tryIdx > -1 && catchIdx > -1 && tryIdx < callIdx && callIdx < catchIdx, "the AI routing call must be inside a try/catch");
});

test("both Twilio and Telnyx inbound routes still go through the single shared ingestInboundMessage (AI wiring covers both providers automatically)", async () => {
  const twilio = await readSource("app", "api", "webhooks", "communications", "twilio", "inbound", "route.ts");
  const telnyx = await readSource("app", "api", "webhooks", "communications", "telnyx", "inbound", "route.ts");
  assert.match(twilio, /ingestInboundMessage\(normalizeTwilioInboundSms\(fields\)\)/);
  assert.match(telnyx, /ingestInboundMessage\(normalizeTelnyxInboundSms\(envelope, rawBody\)\)/);
});

// ─── Scope guardrails ─────────────────────────────────────────────────────────

test("inbound-answer.ts does not import or reference ai-business-operations anywhere", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  assert.doesNotMatch(src, /ai.business.operations/i);
});

test("inbound-answer.ts is server-only", async () => {
  const src = await readSource("lib", "ai-front-desk", "inbound-answer.ts");
  assert.match(src, /import "server-only";/);
});
