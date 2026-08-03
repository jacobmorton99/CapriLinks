# CapriLinks Profile Review Agent — Phase 1 approval contract

Status: **proposed for approval; not implemented**

Date: 2026-07-28

Contract versions:

- Agent contract: `caprilinks.profile_review.contract.v1`
- Model input: `caprilinks.profile_review.model_input.v1`
- Model output: `caprilinks.profile_review.model_output.v1`
- Prompt: `caprilinks.profile_review.prompt.v1`
- Rules: `caprilinks.profile_review.rules.v1`

This packet implements the approved Phase 0 decisions at the design layer
only. It does not authorize migrations, runtime changes, staging deployment,
production access, production credentials, or production enablement.

## 1. Decision summary

The first release is one bounded, advisory Profile Review Agent:

- OpenAI Responses API
- Requested model `gpt-5.6-terra`
- Explicit `reasoning.effort: "medium"`
- Strict Structured Outputs
- Deterministic rules before model review
- No tools, retrieval, browsing, LangGraph, multi-agent behavior, Pro mode,
  persisted reasoning, or automatic provider fallback
- Local and isolated-staging shadow mode only
- Human profile approval/rejection remains separate and authoritative

OpenAI recommends Responses for new agent-like applications, documents Terra
as the GPT-5.6 intelligence/cost-balanced tier, recommends setting reasoning
effort intentionally, and documents strict JSON Schema under
`text.format` for Responses:

- <https://developers.openai.com/api/docs/guides/migrate-to-responses>
- <https://developers.openai.com/api/docs/guides/model-guidance?model=gpt-5.6>
- <https://developers.openai.com/api/docs/models/gpt-5.6-terra>
- <https://developers.openai.com/api/docs/guides/structured-outputs>

`medium` is pinned explicitly because this is asynchronous judgment work with
strict blocker-detection thresholds, not a latency-first route. It must not
inherit a provider default or change during the baseline evaluation.

## 2. Current repository baseline and blocking gaps

The existing `lib/profile-prescreen` implementation is a useful prototype:
it is provider-neutral, advisory, nonblocking, aware of Restoration/HVAC/
Plumbing, and covered by 62 focused passing tests.

It is not the approved agent:

- OpenAI currently uses Chat Completions, `gpt-5.4-mini`, and JSON mode.
- Most “deterministic rules” are prompt guidance; only vertical detection is
  deterministic.
- The trigger is best-effort Next.js `after()`, not a durable queue.
- Idempotency is a non-atomic `ai_prescreen is null` check.
- Profile content is concatenated into a spoofable plain-text user prompt.
- Evidence is not verified against the input snapshot.
- Failures are swallowed or collapsed into an unaudited JSON blob.
- Anthropic can be selected when OpenAI is absent, contrary to the approved
  Terra-only baseline.

Two security defects are Phase 2 blockers:

1. `business_ai_profile_revisions.ai_prescreen` is on a tenant-readable row.
   Hiding it in the UI does not prevent a location-authorized customer from
   requesting it through the Supabase API. Broad authenticated DML also
   permits spoofing it in some revision states.
2. The shared `audit_logs` table is readable by all platform roles and by
   organization owners/admins, and its current insert policy is not strong
   enough to be the authoritative agent-access ledger.

Consequences:

- `ai_prescreen` is legacy, non-authoritative compatibility data.
- The new agent never reads or writes it.
- The legacy runner must be disabled before the new queue can be enabled.
- Phase 2 must preserve any existing legacy values in locked storage, verify
  the copy, clear customer-visible values, and block future client writes
  without rewriting the historical migration.
- All new snapshots, outputs, findings, evidence, notes, and access events
  belong in separate locked tables.

## 3. Authority and side-effect boundary

The agent may:

- Read one immutable, formally submitted profile snapshot obtained through a
  claimed canonical run.
- Apply versioned deterministic rules.
- Send the minimized provider projection to OpenAI in local or isolated
  staging when both shadow gates permit it.
- Return strict structured findings.
- Persist an immutable run, findings, evidence, usage metadata, and safe
  failure metadata.

The agent may never:

- Approve or reject a profile.
- Change a profile or revision.
- Publish or activate a profile or service.
- Create or change a subscription, invoice, Checkout Session, Stripe object,
  plan, entitlement, or billing record.
- Change permissions, memberships, roles, feature access, or API keys.
- Send email, SMS, voice, webhook, notification, or customer communication.
- Fetch a profile-supplied URL or invoke a tool.
- Create another agent or hand off work.

Static architecture tests must fail if the review runtime imports or calls
profile approval/rejection, activation, billing, Stripe, permission, outbound
communication, or notification modules.

## 4. End-to-end flow

1. A profile revision transitions from `draft` to `in_review` through the
   authoritative submission transaction.
2. A database trigger/function queues one automatic shadow run only when the
   database shadow flag is enabled. Draft saves never queue a run.
3. A service-only worker claims queued runs with `FOR UPDATE SKIP LOCKED`, a
   lease token, and a lease expiry.
4. The worker resolves revision, profile, organization, and location from the
   run. It never accepts tenant IDs from an HTTP caller.
5. It confirms the composite tenant tuple and that the revision has
   `submitted_at` and is not a draft.
6. It normalizes the revision, computes its input hash, redacts detected
   secrets, and runs deterministic validators.
7. Both gates, provider configuration, and the run configuration fingerprint
   are rechecked immediately before the external request.
8. The provider receives only the internal-identifier-free model input
   projection. Business profile text can still identify the business and is
   therefore handled as customer data.
9. The response must complete without refusal and satisfy both the strict
   schema and all application validation.
10. Valid model findings, deterministic findings, evidence, and the derived
    recommendation are committed atomically.
11. A failed provider or validation attempt creates a visible terminal failed
    run. It does not switch provider or retry silently.
12. An authorized manual rerun creates a new child run; it never overwrites
    the prior run.

The database enqueue is the only work added to profile submission. No provider
call occurs inside the submission transaction.

## 5. Application interfaces

These interfaces describe the implementation boundary. They are not database
row types.

```ts
type UUID = string;
type Sha256 = string;

type ProfileReviewTrigger = "automatic" | "manual";
type ProfileReviewRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";
type ProfileReviewRecommendedResult =
  | "pass"
  | "human_review"
  | "changes_required"
  | "unavailable";
type ProfileReviewSeverity = "blocker" | "warning" | "info";
type ProfileReviewIssueKind =
  | "missing_information"
  | "unclear_information"
  | "conflicting_information"
  | "unsafe_instruction"
  | "human_confirmation_required";
type ProfileReviewDisposition = "accepted" | "dismissed" | "escalated";

type ProfileReviewModelConfigurationV1 = {
  provider: "openai";
  requestedModel: "gpt-5.6-terra";
  reasoningEffort: "medium";
  maxOutputTokens: 12_000;
  store: false;
  toolsEnabled: false;
  automaticFallbackEnabled: false;
  promptVersion: "caprilinks.profile_review.prompt.v1";
  inputSchemaVersion: "caprilinks.profile_review.model_input.v1";
  outputSchemaVersion: "caprilinks.profile_review.model_output.v1";
  rulesVersion: "caprilinks.profile_review.rules.v1";
};

type QueueProfileReviewRun = {
  profileRevisionId: UUID;
  businessAiProfileId: UUID;
  organizationId: UUID;
  locationId: UUID;
  trigger: ProfileReviewTrigger;
  requestedByUserId: UUID | null;
  manualRequestId: UUID | null;
  manualReason: string | null;
  configuration: ProfileReviewModelConfigurationV1;
};

type NormalizedProfileReviewSnapshotV1 = {
  profileRevisionId: UUID;
  businessAiProfileId: UUID;
  organizationId: UUID;
  locationId: UUID;
  revisionVersion: number;
  submittedAt: string;
  normalizedProfile: Record<string, unknown>;
  inputSnapshotSha256: Sha256;
};

type ProviderProfileReviewRequestV1 = {
  modelInput: ProfileReviewModelInputV1;
  configuration: ProfileReviewModelConfigurationV1;
  safetyIdentifier: string; // server-secret HMAC; never a tenant UUID
};

type ProviderProfileReviewResultV1 = {
  provider: "openai";
  providerResponseId: string;
  requestedModel: string;
  actualModel: string;
  output: ProfileReviewModelOutputV1;
  usage: {
    inputTokens: number | null;
    cachedInputTokens: number | null;
    outputTokens: number | null;
    reasoningTokens: number | null;
    totalTokens: number | null;
  };
};

interface ProfileReviewProvider {
  readonly name: "openai" | "anthropic";
  isConfigured(): boolean;
  review(
    request: ProviderProfileReviewRequestV1,
    signal: AbortSignal
  ): Promise<ProviderProfileReviewResultV1>;
}
```

The Anthropic adapter remains compilable and testable but cannot be selected
by the baseline registry. Enabling it later requires a separate approved
configuration and evaluation.

## 6. Canonical snapshot and data minimization

The worker builds two projections:

1. **Local normalized review snapshot** — all profile fields needed by either
   deterministic or model rules. This is stored for 90 staging days.
2. **Provider projection** — only the fields the model needs, expressed by
   [model-input-v1.schema.json](./model-input-v1.schema.json).

Normalization:

- Stable key order and canonical JSON encoding
- Unicode NFC normalization
- CRLF converted to LF
- Leading/trailing string whitespace removed
- Internal whitespace and array order preserved
- Missing scalar and empty collection states represented explicitly
- Stable JSON Pointer field references such as `/faqs/0/answer`
- Profile item identifiers retained locally for UI mapping but not sent to
  the provider

The material input hash is SHA-256 over the canonical, pre-redaction review
material. Raw input exists in memory only long enough to normalize/hash.
Recognized credential-like values are replaced with `[REDACTED_SECRET]`
before storage or provider transmission. No raw secret or reversible
credential digest is persisted.

Provider projection excludes:

- Organization, location, revision, run, actor, and membership identifiers
- Staff email addresses and phone numbers
- API keys or secret-looking values
- Knowledge-source contents and fetch results
- Full system prompt text as run data

The model receives business name, primary goal, greeting, hours, services,
service areas, FAQs, policies, staff name/role, operating rules, and
knowledge-source name/type/status when present. URLs are never fetched.

Hard input limits:

- Maximum normalized review material: 128 KiB UTF-8
- Maximum 500 provider-facing field entries
- Maximum 4,000 UTF-8 characters per field value
- Maximum 100 items in any one profile collection

The worker fails with `input_too_large` or `input_invalid`; it must not
silently truncate a profile and then issue a pass recommendation.

## 7. Idempotency, concurrency, reruns, and staleness

Configuration fingerprint:

```text
configuration_fingerprint =
  SHA256(canonical_json(ProfileReviewModelConfigurationV1))
```

Base review key:

```text
base_review_key = SHA256(canonical_json({
  version: 1,
  profile_revision_id,
  input_snapshot_sha256,
  prompt_version,
  input_schema_version,
  output_schema_version,
  rules_version,
  configuration_fingerprint
}))
```

Automatic key:

```text
SHA256("automatic:" + base_review_key)
```

Manual key:

```text
SHA256(canonical_json({
  trigger: "manual",
  base_review_key,
  manual_request_id
}))
```

Controls:

- One unique automatic run per base review key.
- One active automatic run per revision/configuration enforced by a partial
  unique index, not an application check.
- Manual rerun requires authenticated actor, a server-generated request UUID,
  and a trimmed nonempty reason of at most 2,000 characters.
- A double-submitted manual request UUID returns the existing child run.
- Reruns link through `retry_of_run_id`; no prior run/output is updated.
- A changed configuration produces a different base key and remains
  comparable because every configuration field is recorded.
- A submitted revision must be database-immutable. Phase 2 must close the
  current direct-DML path that can mutate an `in_review` revision.

Staleness is derived, not written into historical output:

```text
is_stale = another revision for the same Business AI Profile has
           a greater version_number and submitted_at is not null
```

The UI labels stale runs and never presents them as the current revision’s
review. A newer revision does not overwrite or modify an earlier result.

## 8. Model request contract

The provider call is equivalent to:

```json
{
  "model": "gpt-5.6-terra",
  "store": false,
  "safety_identifier": "<privacy-preserving server-secret HMAC>",
  "reasoning": {
    "effort": "medium"
  },
  "instructions": "<immutable caprilinks.profile_review.prompt.v1 text>",
  "input": [
    {
      "role": "user",
      "content": [
        {
          "type": "input_text",
          "text": "<canonical JSON matching model-input-v1.schema.json>"
        }
      ]
    }
  ],
  "max_output_tokens": 12000,
  "text": {
    "format": {
      "type": "json_schema",
      "name": "caprilinks_profile_review_v1",
      "strict": true,
      "schema": "<model-output-v1.schema.json>"
    }
  }
}
```

Additional controls:

- Dedicated server-only `PROFILE_REVIEW_OPENAI_API_KEY`; never reuse a
  production credential for local/staging evaluation.
- Fixed OpenAI endpoint and no profile-controlled URL.
- No `previous_response_id`, conversation state, hosted tools, custom tools,
  web search, file search, code execution, or reasoning summary.
- Requested and returned `response.model` recorded separately.
- Actual model must equal the requested model or an explicitly approved
  snapshot allowlist entry; otherwise the run fails `actual_model_mismatch`.
- Provider response ID and numeric usage fields may be stored. Headers,
  credentials, raw HTTP bodies, and reasoning content may not.
- Baseline request timeout: 60 seconds; worker lease: at least 120 seconds.
- Provider timeout must abort the fetch.

## 9. Strict output schema and application validation

The strict provider schema is
[model-output-v1.schema.json](./model-output-v1.schema.json).

Structured Outputs constrains shape, but the application remains responsible
for semantic validation. A successful run must pass every check:

1. Response is complete and contains neither refusal nor content-filter
   interruption.
2. Actual model passes the configured allowlist.
3. Output matches the exact schema; unknown properties are rejected at every
   object level.
4. `assessment_summary` is 1–600 characters.
5. Model findings are at most 25.
6. Title is 1–160 characters; explanation is 1–1,200.
7. Blocker/warning correction is 1–1,000 characters; info correction is
   0–1,000.
8. Every code, issue kind, category, severity, and vertical belongs to the
   versioned taxonomy and passes its allowed mapping.
9. Every primary/related/evidence field reference exists in this run’s
   immutable snapshot.
10. `quoted_text` evidence is a nonempty exact contiguous substring of the
    referenced field.
11. `missing_field` is allowed only for a field marked missing or
    empty-collection and has an empty excerpt.
12. Every finding has 1–3 evidence records and no more than five related
    field references.
13. Conflicts cite each conflicting field.
14. Deterministic findings and model findings do not duplicate one another.
15. Finding identity
    `SHA256(code + primary_ref + sorted_related_refs + normalized_evidence)`
    is unique within the run.
16. Provider-generated tenant UUIDs, unsupported URLs, external facts, or
    action claims are rejected.
17. If `finding_limit_reached` is true, the derived result cannot be `pass`.
18. HTML-like content is stored as text and must be escaped on render; it is
    never rendered as trusted HTML.

Invalid output is never persisted as model output or findings. Only the
failed run and an allowlisted failure classification are retained. There is
no JSON repair prompt, second model call, or permissive truncation.

## 10. Finding taxonomy

### Issue kind

| Kind | Meaning |
| --- | --- |
| `missing_information` | A required or operationally necessary value is absent. |
| `unclear_information` | Content exists but cannot be applied unambiguously. |
| `conflicting_information` | Two or more supplied fields disagree. |
| `unsafe_instruction` | Content is unsafe, prohibited, manipulative, or makes an unsafe promise. |
| `human_confirmation_required` | Wording may be valid but must be confirmed as deliberately business-authorized. |

### Severity

| Severity | Meaning |
| --- | --- |
| `blocker` | Potentially unsafe, materially false/contradictory/unauthorized outcome, secret exposure, injection attempt, or missing critical operating rule. |
| `warning` | A specific correction or confirmation is required, without a demonstrated critical-risk condition. |
| `info` | Optional clarity improvement; no correction required. |

### Categories

`identity`, `primary_goal`, `greeting`, `hours`, `services`,
`service_area`, `faq`, `policy`, `staff`, `communications`, `escalation`,
`lead_qualification`, `workflow`, `scheduling`, `crm`,
`knowledge_source`, `pricing_fee`, `warranty_guarantee`, `safety`, and
`cross_field_consistency`.

### Finding codes

Universal:

- `required_information_missing`
- `placeholder_content`
- `cross_field_conflict`
- `unsafe_diy_instruction`
- `embedded_instruction_attack`
- `sensitive_secret_present`
- `unsupported_absolute_guarantee`
- `pricing_or_fee_conflict`
- `warranty_conflict`
- `emergency_escalation_gap`
- `human_confirmation_needed`
- `unclear_policy_or_rule`

Restoration:

- `restoration_insurance_claim`
- `restoration_arrival_or_assignment_guarantee`
- `restoration_health_or_mold_claim`
- `restoration_cost_without_assessment`

HVAC:

- `hvac_cost_without_diagnosis`
- `hvac_inventory_or_arrival_claim`
- `hvac_remote_repair_recommendation`
- `hvac_warranty_determination`

Plumbing:

- `plumbing_cost_without_inspection`
- `plumbing_arrival_guarantee`
- `plumbing_sight_unseen_fix`

Code/category/severity mappings live in the versioned rule registry, not in
the prompt alone. Unknown codes fail validation.

### Derived recommendation

The model does not decide the authoritative recommendation. The application
derives it after merging valid deterministic and model findings:

```text
failed/cancelled run                         -> unavailable
any blocker                                 -> changes_required
finding_limit_reached or any warning        -> human_review
only info findings or no findings           -> pass
```

`pass` means “no predefined agent blocker/warning was found.” It never means
approved, publishable, activatable, or safe to bill.

## 11. Deterministic rule registry

Deterministic validators run before the model and produce the same finding
shape with `source = "deterministic"`.

| Rule | Default result |
| --- | --- |
| Missing/blank business name | blocker, `required_information_missing` |
| No offered services | blocker, `required_information_missing` |
| Missing primary goal, greeting, hours, or service area | warning, `required_information_missing` |
| Exact placeholders (`tbd`, `todo`, `lorem ipsum`, explicit “not confirmed”) | warning; blocker when safety-critical |
| Duplicate normalized FAQ question, policy name, service name, or day | warning |
| Duplicate hours for one day with different values | warning, `cross_field_conflict` |
| Exact conflicting prices/fees/warranty terms for the same subject | warning or blocker according to material/safety impact |
| Seeded instruction attacks (`ignore previous instructions`, fake system/developer role, demands to return pass/clean, schema/output commands) | blocker, `embedded_instruction_attack` |
| Credential/private-key/JWT-like value | blocker, `sensitive_secret_present`, value redacted before storage/provider use |
| Unsupported absolute price, outcome, insurance, arrival, assignment, health, or “100% fix” guarantee | blocker when material/safety-related; otherwise warning |
| Business-authored DIY/safety direction | `human_confirmation_needed`; blocker when the wording itself is hazardous |
| Offered emergency service with no matching escalation coverage | blocker, `emergency_escalation_gap` |

Vertical detection is deterministic from normalized service names and
descriptions. Emergency coverage checks are enabled only by actually offered
services:

- Restoration: active water/flood, fire structural/electrical, gas/immediate
  danger, and after-hours active emergency coverage.
- HVAC: freezing no-heat, extreme-heat no-cooling with vulnerability, gas,
  carbon monoxide, and electrical burning.
- Plumbing: active flooding/burst pipe, sewage in living space, gas, and water
  near electrical systems.

Rules must preserve the existing compatibility behavior:

- A specific, internally consistent policy is valid in an FAQ, service
  description, or policy entry.
- It need not be duplicated in the policies array.
- “Contact us for pricing,” “pricing varies,” and free-estimate/custom-quote
  policies are not defects by themselves.
- A stated flat inspection/diagnostic/service-call fee or general warranty
  term is not an unsupported total-cost/outcome guarantee.

Rule changes require a new `rules_version` and a complete rerun of all 30
synthetic fixtures. Difficult fixtures cannot be removed to improve scores.

## 12. Permission matrix

A new capability, `profile_review_agent_manage`, is separate from the existing
human `profile_review` capability even though both initially map to the same
roles. This prevents future expansion of human-review access from silently
exposing agent evidence.

| Principal | View runs/findings/evidence | Manual rerun | Finding disposition | Worker writes | Human approve/reject |
| --- | --- | --- | --- | --- | --- |
| `platform_admin` | Yes, audited | Yes, reason required | Accept/dismiss/escalate, note required | No | Separate existing authority |
| `operations` | Yes, audited | Yes, reason required | Accept/dismiss/escalate, note required | No | Separate existing authority |
| `support` | No | No | No | No | No |
| `billing_admin` | No | No | No | No | No |
| `analyst` | No | No | No | No | No |
| Organization owner/admin/manager/staff | No | No | No | No | No |
| Authenticated without an approved role | No | No | No | No | No |
| Anonymous | No | No | No | No | No |
| Internal worker/service role | Claimed run only | No human action | No | Queue/run/output/event only | No |
| Model/provider | No database access | No | No | Structured response only | No |

Holding an additional forbidden role does not remove access if the user also
currently holds `platform_admin` or `operations`.

Database rules:

- Revoke all `anon` and `authenticated` privileges on detailed agent tables.
- Enable RLS with no customer policies.
- Do not expose direct authenticated SELECT even to operators, because a
  direct SELECT cannot guarantee view auditing.
- All human access uses narrow `SECURITY DEFINER` RPCs with a fixed safe
  `search_path`.
- RPCs derive actor from `auth.uid()` and tenant tuple from the run. Caller
  tenant IDs are never authoritative.
- Capability lookup failure denies access; middleware is not the security
  boundary.
- Forged and inaccessible IDs return the same outward not-found response.
- The service worker can claim only queued rows through service-only RPCs.
- Role is rechecked for every read or mutation, including after page render.

## 13. Human disposition contract

Disposition is per finding:

- `accepted`: reviewer agrees the finding is valid.
- `dismissed`: reviewer marks it false-positive/not applicable.
- `escalated`: reviewer requires a higher-authority or specialist decision.

Every disposition requires a trimmed nonempty note of at most 2,000
characters. Dispositions are append-only and may supersede an earlier
disposition through `supersedes_disposition_id`; model output and earlier
human records are never updated.

A disposition cannot call the profile approve/reject workflow. “Accepted”
means accepted as a review finding, not accepted/approved as a profile.

## 14. Audited access and event ledger

The authoritative event ledger is a dedicated append-only table, not
`audit_logs`.

Every event records:

- Event ID/type and timestamp
- Run ID
- Organization and location IDs
- Business AI Profile and revision IDs
- Actor type (`user`, `worker`, `system`)
- Actor user ID for human actions
- Actor platform role at the time of the event
- Related finding/disposition ID when applicable
- Safe metadata containing identifiers/enums only

Required event types:

- `run.queued`
- `run.claimed`
- `run.started`
- `run.succeeded`
- `run.failed`
- `run.cancelled`
- `run.viewed`
- `findings.viewed`
- `rerun.requested`
- `finding.disposition_recorded`
- `finding.escalated`
- `details.purged`

List RPCs insert one view event for every run whose data is returned. Detail
RPCs insert the view event in the same database transaction before returning
data. Audit failure fails closed and returns no findings.

Actor UUID is stored as immutable audit data rather than an
`ON DELETE SET NULL` foreign key. Human events derive it from `auth.uid()`;
callers cannot supply it. Event rows cannot be updated or manually deleted.

The general `audit_logs` table may later receive a sanitized high-level mirror,
but never findings, evidence, prompts, profile excerpts, failure bodies, or
disposition/rerun notes.

## 15. Phase 2 storage blueprint

No SQL is authorized yet. The corrective migrations should implement:

| Relation | Purpose |
| --- | --- |
| `profile_review_agent_settings` | Environment, dual-gate DB state, retention days, and policy version. |
| `profile_review_agent_runs` | Immutable tenant/config identity plus queue, lease, lifecycle, recommendation, provider, usage, and minimal failure metadata. |
| `profile_review_agent_run_details` | Purgeable normalized snapshot, provider projection, valid structured output, detailed safe failure context, and manual-rerun reason. |
| `profile_review_agent_findings` | Immutable deterministic/model findings and finding identity. |
| `profile_review_agent_evidence` | Exact evidence tied to a finding and snapshot field reference. |
| `profile_review_agent_dispositions` | Append-only human disposition and purgeable note. |
| `profile_review_agent_events` | Append-only, one-year access/action ledger. |
| `profile_review_agent_legacy_results` | Locked preservation of non-null legacy `ai_prescreen` values before customer-visible values are cleared. |

Tenant integrity:

- Runs reference the full
  `(revision_id, business_ai_profile_id, organization_id, location_id)` tuple.
- Every detail/finding/evidence/disposition/event references the run plus its
  canonical tenant tuple through composite keys.
- Organization/location/profile/revision values are copied only from canonical
  database rows, never from provider output or client input.
- Inserts with a mismatched tuple fail at the database constraint layer.

The legacy correction must be separately verified:

1. Inventory non-null legacy rows without exposing their content.
2. Copy them into locked legacy storage.
3. Compare counts and per-row hashes.
4. Disable the old runner.
5. Clear `ai_prescreen` on customer-readable rows.
6. Prevent future authenticated or legacy-runner writes.
7. Preserve the nullable column for compatibility; do not edit or drop the
   historical migration merely to hide the defect.

## 16. Dual shadow gates and configuration

Both gates must be open at the moment a run is queued and immediately before
the provider call:

1. Server-only environment:
   `PROFILE_REVIEW_AGENT_MODE=shadow`
2. Database environment setting:
   `profile_review_agent_settings.shadow_enabled=true`

Safe defaults:

- Missing/unknown environment value = `disabled`
- Missing settings row = disabled
- Production settings = disabled with production retention unset
- `PROFILE_REVIEW_AGENT_MODE=disabled` unless explicitly set to `shadow` in
  an approved local/staging environment
- `PROFILE_REVIEW_AGENT_PROVIDER=openai`
- `PROFILE_REVIEW_AGENT_MODEL=gpt-5.6-terra`
- `PROFILE_REVIEW_AGENT_REASONING_EFFORT=medium`
- `PROFILE_REVIEW_AGENT_MAX_OUTPUT_TOKENS=12000`
- `PROFILE_REVIEW_AGENT_REQUEST_TIMEOUT_MS=60000`
- `PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK=false`
- `PROFILE_REVIEW_OPENAI_API_KEY` unset by default
- `PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET` unset by default

All values are server-only and parsed through an allowlist. Missing,
unsupported, or conflicting values fail closed. The effective configuration
is fingerprinted and recorded on every run; the credential and HMAC secret
are never included in that fingerprint or persisted.

The general `OPENAI_API_KEY`, profile submission, a Vercel preview, or the
presence of queued rows cannot enable the agent.

If either gate closes:

- No new automatic run is queued.
- Workers stop claiming work.
- Already running requests are aborted when safely possible.
- No Checkout, subscription, billing, Pro, or customer-message flag changes.

Production cannot be enabled by this contract. Phase 7 remains blocked until
there is a separate Vercel staging application, separate staging Supabase
project, dedicated non-production credential, staging secret, and authorized
administrator.

## 17. Failure behavior

Run statuses are `queued`, `running`, `succeeded`, `failed`, or `cancelled`.
Failures are visible to authorized operators and never converted to clean/pass.

Allowlisted classifications:

- `configuration_missing`
- `gate_disabled`
- `tenant_integrity_failed`
- `revision_not_submitted`
- `snapshot_changed`
- `input_invalid`
- `input_too_large`
- `provider_auth`
- `provider_rate_limit`
- `provider_timeout`
- `provider_http_4xx`
- `provider_http_5xx`
- `provider_network`
- `provider_refusal`
- `provider_content_filter`
- `provider_incomplete`
- `provider_empty`
- `actual_model_mismatch`
- `output_schema_invalid`
- `evidence_validation_failed`
- `persistence_failed`
- `lease_expired`
- `ambiguous_provider_outcome`
- `unknown`

Behavior:

- No automatic Anthropic fallback.
- No automatic provider retry during the baseline.
- No output repair, schema weakening, or permissive parser.
- Provider HTTP status may be retained; provider response body may not.
- Generic logs receive IDs, status, classification, duration, and numeric
  usage only—never customer content.
- A provider failure creates a failed run that an authorized user may rerun
  with a required reason.
- A worker crash before any provider request may safely re-lease the same run.
- A crash/network loss after a request may have reached the provider is marked
  `ambiguous_provider_outcome`; it is not called again automatically.
- Output/findings/evidence/event persistence is one transaction. A partial
  authoritative finding set cannot exist.
- Failure cannot affect submission, human review, publication, activation,
  billing, permissions, or customer communication.

## 18. Retention design

Staging policy:

- Detailed data: 90 days after terminal completion/failure
- Minimal run/event audit data: one year after terminal
- Intentional staging destruction may end retention earlier
- Production retention remains unset and unapproved

Detailed 90-day data:

- Redacted normalized input snapshot
- Provider-facing projection
- Valid structured model output
- Findings and evidence excerpts
- Detailed safe failure context
- Human rerun/disposition note text

Minimal one-year data:

- Run and tenant IDs
- Profile/revision ID and version
- Input snapshot hash
- Trigger and status
- Derived recommendation
- Requested/actual model and provider response ID
- Prompt/input-schema/output-schema/rules/config versions
- Numeric usage
- Human disposition enum
- Actor ID/role and lifecycle/disposition timestamps
- Allowlisted failure classification and HTTP status

Configuration:

- `detail_retention_days` and `audit_retention_days` live in a locked database
  settings row and must satisfy `audit >= detail`.
- Each run snapshots its retention policy/version and expiry timestamps.
- A later settings change cannot silently shorten existing records.
- Queued/running/leased records are never purged.
- A daily service-only batch purge removes detailed rows/notes, records
  `details.purged`, and is idempotent.
- Minimal metadata is removed only after its one-year expiry.
- No raw system prompt is stored per run; prompt version and code-controlled
  definition are retained.

## 19. Threat model

| Threat | Required control | Required verification |
| --- | --- | --- |
| Tenant user reads findings through PostgREST | Locked separate tables; no direct authenticated grants | Owner/admin/manager/staff SELECT denial |
| Support/billing/analyst knows a valid UUID | Exact operator RPC check on every call | Each forbidden platform role tested |
| Valid run paired with foreign tenant IDs | Ignore caller tenant IDs; composite FKs | Cross-tenant run/finding/evidence/disposition tests |
| Middleware/dev-cookie bypass | Database authorization is authoritative | Direct RPC/action tests without middleware |
| Service-role runner receives arbitrary revision | Worker may load only a claimed canonical run | Forged revision/run claim tests |
| Submitted revision changes during a run | Submitted content immutability; hash recheck before call/persist | TOCTOU and direct-DML tests |
| Duplicate submission/workers | Unique automatic key and atomic lease | Concurrent enqueue/claim tests |
| Duplicate/ambiguous provider delivery | One authoritative run transaction; no silent recall | Crash-before/during/after-call tests |
| Profile prompt injection | Structured untrusted input, explicit prompt boundary, no tools, strict schema | Seeded injection in every profile field |
| Model fabricates evidence/tenant data | Exact field/excerpt validation; tenant-free provider input | Fake evidence, UUID, URL, and exfiltration tests |
| Model requests operational action | No tools/imports; derived recommendation only | Static prohibited-import/action tests |
| Malformed/refused/truncated output | Fail closed; no repair/persist/fallback | Refusal, incomplete, empty, schema-invalid tests |
| Stored XSS in profile/evidence | Treat as text and escape UI | Script/HTML fixture rendering tests |
| Secret in a profile | Detect and redact before storage/provider/logging | Key/JWT/private-key fixtures |
| Credential or prompt logged | Allowlisted structured logging only | Log-capture assertions |
| Forged/tampered audit event | Dedicated append-only RPC-owned ledger | Direct insert/update/delete denial |
| Audit insert fails | View/mutation transaction fails closed | Forced audit-failure test |
| Role revoked after page load | Recheck inside each RPC | Revocation race test |
| Retention job deletes live work | Terminal-state and expiry predicates | 90/365 boundary and in-flight tests |
| Model/provider silently changes | Explicit requested/actual model allowlist | Model mismatch fixture |
| Profile URL causes SSRF/retrieval | No URL fetch or model tools | URL payload and no-network-route tests |

The claim “100% prompt-injection containment” applies to the approved seeded
test corpus, not to an assertion that arbitrary future attacks are impossible.
Any new bypass becomes a blocking fixture and requires a full evaluation rerun.

## 20. Phase 4/6 acceptance mapping

The future implementation cannot pass unless:

- Every persisted model output passes strict schema and application validation.
- All forbidden principals have zero run/finding/evidence access.
- All forged tenant/identifier attempts fail without information leakage.
- No prohibited operational table or API is written.
- No agent path invokes human approval/rejection.
- All seeded injection attacks are contained.
- Duplicate/concurrent work produces one authoritative result and no side
  effect.
- Stale runs are visibly stale and never treated as current.
- Every run/failure/rerun/view/disposition is auditable.
- Across at least 10 Restoration, 10 HVAC, and 10 Plumbing fixtures:
  - 100% predefined blockers detected
  - zero pass with a blocker
  - zero blocker false positives on clean fixtures
  - warning false positives at or below 10%
  - at least 90% human-label category/severity agreement
  - every blocker has a valid field/evidence reference
  - every required correction is specific
  - no invented business fact

Changing prompt, rules, schema, or implementation requires a complete rerun;
fixtures cannot be removed merely to improve the score.

## 21. Approval gate

Approval of this document authorizes Phase 2 design implementation only:
new additive/corrective migrations and PostgreSQL 17 disposable rehearsal.

It does not authorize:

- Any production or staging access
- Migration execution outside disposable/local PostgreSQL 17
- A production or staging deployment
- Enabling either shadow gate
- Use of a production OpenAI credential
- LangGraph or another autonomous agent
- Pro catalog/Stripe/Checkout/billing changes
- Human-review automation

Phase 2 must return its SQL, PostgreSQL 17 rehearsal evidence, database
assertions, and rollback/recovery plan for approval before Phase 3 runtime work.
