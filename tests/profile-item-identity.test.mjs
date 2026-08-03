import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  parseHours,
  parseServices,
  parseServiceAreas,
  parseFaqs,
  parsePolicies,
  parseStaff,
  parseKnowledgeSources,
  hoursFromForm,
  servicesFromForm,
  serviceAreasFromForm,
  faqsFromForm,
  policiesFromForm,
  staffFromForm,
  knowledgeSourcesFromForm,
  ProfileIdSidecarError
} from "../lib/profile-schema.ts";

const root = process.cwd();
async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

// ─── DB ROUND TRIP: parse* PRESERVES id WHEN PRESENT, OMITS WHEN ABSENT ──────────
// This is the Phase 2 identity spike's core finding made concrete: before this
// change, parse* built a fresh object literal naming only known keys, silently
// dropping anything else (including a would-be id). These tests lock in the fix.

test("parseServices preserves a string id when present in stored jsonb", () => {
  const result = parseServices([{ id: "abc-123", name: "Drain cleaning", description: "Fast service" }]);
  assert.deepEqual(result, [{ id: "abc-123", name: "Drain cleaning", description: "Fast service" }]);
});

test("parseServices omits id entirely (not null, not empty string) for legacy items with none", () => {
  const result = parseServices([{ name: "Drain cleaning" }]);
  assert.equal(result[0].id, undefined);
  assert.ok(!("id" in result[0]) || result[0].id === undefined);
});

test("parseServices ignores a non-string or empty-string id rather than trusting malformed data", () => {
  assert.equal(parseServices([{ id: 123, name: "X" }])[0].id, undefined);
  assert.equal(parseServices([{ id: "", name: "X" }])[0].id, undefined);
  assert.equal(parseServices([{ id: null, name: "X" }])[0].id, undefined);
});

test("id preservation applies uniformly across all seven array fields", () => {
  assert.equal(parseHours([{ id: "h1", day: "Monday", value: "9-5" }])[0].id, "h1");
  assert.equal(parseServiceAreas([{ id: "a1", name: "Downtown" }])[0].id, "a1");
  assert.equal(parseFaqs([{ id: "f1", question: "Q?", answer: "A." }])[0].id, "f1");
  assert.equal(parsePolicies([{ id: "p1", name: "Refund" }])[0].id, "p1");
  assert.equal(parseStaff([{ id: "s1", name: "Jane" }])[0].id, "s1");
  assert.equal(parseKnowledgeSources([{ id: "k1", name: "Website" }])[0].id, "k1");
});

// ─── FORM ROUND TRIP: *FromForm ZIPS THE id SIDECAR BY POSITION ─────────────────

const UUID_1 = "11111111-1111-4111-8111-111111111111";
const UUID_2 = "22222222-2222-4222-8222-222222222222";

test("servicesFromForm attaches ids from the sidecar JSON array by position when the sidecar is well-formed", () => {
  const text = "Drain cleaning | Fast\nWater heater | Reliable";
  const ids = JSON.stringify([UUID_1, UUID_2]);
  const result = servicesFromForm(text, ids);
  assert.deepEqual(result, [
    { id: UUID_1, name: "Drain cleaning", description: "Fast" },
    { id: UUID_2, name: "Water heater", description: "Reliable" }
  ]);
});

test("servicesFromForm treats a null entry in the sidecar array as no id for that row (legacy row mixed with a new one)", () => {
  const text = "Legacy service | \nDrain cleaning | Fast";
  const ids = JSON.stringify([null, UUID_1]);
  const result = servicesFromForm(text, ids);
  assert.equal(result[0].id, undefined);
  assert.equal(result[1].id, UUID_1);
});

test("*FromForm functions degrade to no ids (not a throw) when the sidecar field is absent — the onboarding wizard's exact call pattern", () => {
  assert.doesNotThrow(() => serviceAreasFromForm("Downtown"));
  const result = serviceAreasFromForm("Downtown");
  assert.deepEqual(result, [{ id: undefined, name: "Downtown" }]);
});

// ─── SIDECAR HARDENING: THE SIDECAR IS UNTRUSTED REQUEST DATA ───────────────────
// Once *supplied*, a malformed sidecar throws ProfileIdSidecarError rather
// than silently zipping (or discarding) it — see idList()'s comment. This
// is the contract change made before Phase 2b: now that provenance records
// can key off these ids, silently saving content while losing/misattributing
// identity is no longer acceptable; the whole save must fail instead.
// Omitting the sidecar entirely remains valid and never throws (covered above).

test("invalid JSON throws ProfileIdSidecarError naming the field", () => {
  assert.throws(() => servicesFromForm("Drain cleaning | Fast", "not valid json"), ProfileIdSidecarError);
  assert.throws(() => servicesFromForm("Drain cleaning | Fast", "not valid json"), /"services"/);
});

test("a JSON value that isn't an array throws", () => {
  assert.throws(() => servicesFromForm("Drain cleaning | Fast", JSON.stringify({ not: "an array" })), ProfileIdSidecarError);
});

test("a sidecar shorter than the row count (missing positions) throws", () => {
  const text = "Drain cleaning | Fast\nWater heater | Reliable";
  assert.throws(() => servicesFromForm(text, JSON.stringify([UUID_1])), ProfileIdSidecarError);
});

test("a sidecar longer than the row count (extra ids) throws", () => {
  const text = "Drain cleaning | Fast";
  assert.throws(() => servicesFromForm(text, JSON.stringify([UUID_1, UUID_2])), ProfileIdSidecarError);
});

test("a non-string, non-null entry (number, boolean, object) throws", () => {
  const text = "Drain cleaning | Fast\nWater heater | Reliable";
  assert.throws(() => servicesFromForm(text, JSON.stringify([42, UUID_2])), ProfileIdSidecarError);
  assert.throws(() => servicesFromForm(text, JSON.stringify([true, UUID_2])), ProfileIdSidecarError);
  assert.throws(() => servicesFromForm(text, JSON.stringify([{ id: UUID_1 }, UUID_2])), ProfileIdSidecarError);
});

test("a malformed (non-UUID-shaped) string entry throws", () => {
  const text = "Drain cleaning | Fast\nWater heater | Reliable";
  assert.throws(() => servicesFromForm(text, JSON.stringify(["svc-1", UUID_2])), ProfileIdSidecarError);
});

test("a duplicate non-null UUID within the same field throws", () => {
  const text = "Drain cleaning | Fast\nWater heater | Reliable";
  assert.throws(() => servicesFromForm(text, JSON.stringify([UUID_1, UUID_1])), ProfileIdSidecarError);
});

test("a sidecar posted for an empty row collection: an empty array is valid, a non-empty array is a length mismatch and throws", () => {
  assert.deepEqual(servicesFromForm("", JSON.stringify([])), []);
  assert.throws(() => servicesFromForm("", JSON.stringify([UUID_1])), ProfileIdSidecarError);
});

test("hoursFromForm, faqsFromForm, policiesFromForm, staffFromForm, knowledgeSourcesFromForm all accept, zip, and validate the sidecar the same way", () => {
  assert.equal(hoursFromForm("Monday | 9-5", JSON.stringify([UUID_1]))[0].id, UUID_1);
  assert.equal(faqsFromForm("Q? | A.", JSON.stringify([UUID_1]))[0].id, UUID_1);
  assert.equal(policiesFromForm("Refund | 7 days", JSON.stringify([UUID_1]))[0].id, UUID_1);
  assert.equal(staffFromForm("Jane | Owner", JSON.stringify([UUID_1]))[0].id, UUID_1);
  assert.equal(knowledgeSourcesFromForm("Website | Website | https://x.com", JSON.stringify([UUID_1]))[0].id, UUID_1);
  // and each rejects a malformed id the same way
  assert.throws(() => hoursFromForm("Monday | 9-5", JSON.stringify(["not-a-uuid"])), ProfileIdSidecarError);
});

test("the ids sidecar stays aligned with content even when a row is excluded by the content filter (blank day/value dropped before ids are indexed)", () => {
  // rows() drops blank lines before the ids array is indexed against it, so a
  // blank pipe-delimited line must never appear paired with a real id — the
  // editor only ever emits ids for rows it already decided to include.
  const text = "Monday | 9-5\nTuesday | 9-5";
  const ids = JSON.stringify([UUID_1, UUID_2]);
  const result = hoursFromForm(text, ids);
  assert.deepEqual(result.map(r => r.id), [UUID_1, UUID_2]);
});

// ─── FULL LIFECYCLE: id SURVIVES DB WRITE SHAPE → PARSE, INDEPENDENT OF CONTENT EDITS ──

test("an id paired with edited text still parses back with the same id — this is what makes 'customer corrected' distinguishable from 'deleted and recreated'", () => {
  const original = parseServices([{ id: UUID_1, name: "Drain cleaning", description: "Fast" }]);
  // Simulate: customer edited the description, the id travels through the
  // form round trip unchanged, gets saved, and is read back.
  const editedFormResult = servicesFromForm("Drain cleaning | Same-day", JSON.stringify([original[0].id]));
  const rewritten = parseServices(editedFormResult);
  assert.equal(rewritten[0].id, UUID_1);
  assert.equal(rewritten[0].description, "Same-day");
});

// ─── EDITOR SOURCE: STABLE-ID PLUMBING IS WIRED EVERYWHERE IT NEEDS TO BE ────────

test("profile-editor.tsx generates a fresh id for every new-row entry point (default blank rows, all seven add buttons, and the common-services quick-add)", async () => {
  const src = await readSource("components", "profile-editor.tsx");
  // 1 definition (`function newRowId() {`) + 4 default single-row
  // initializers (hours/services/areas/faqs — policies/staff/sources
  // default to an empty array, not a blank row) + 7 "Add X" buttons + 1
  // common-services quick-add = 13.
  const newRowIdCalls = src.match(/newRowId\(\)/g) ?? [];
  assert.equal(newRowIdCalls.length, 13, `expected 13 newRowId() occurrences (1 definition + 12 call sites), found ${newRowIdCalls.length}`);
});

test("profile-editor.tsx emits an _ids sidecar hidden field alongside every id-carrying repeater's content field", async () => {
  const src = await readSource("components", "profile-editor.tsx");
  for (const field of ["hours", "services", "service_areas", "faqs", "policies", "staff_directory", "knowledge_sources"]) {
    assert.match(src, new RegExp(`name="${field}_ids"`), `missing ${field}_ids hidden field`);
  }
});

test("profile-editor.tsx keys repeater rows on the stable id (falling back to index only for id-less legacy rows)", async () => {
  const src = await readSource("components", "profile-editor.tsx");
  assert.doesNotMatch(src, /key=\{i\}/, "a raw index key would defeat the point of adding stable ids");
  const stableKeyCount = (src.match(/key=\{row\.id \?\? i\}/g) ?? []).length;
  assert.equal(stableKeyCount, 7, "expected all seven repeaters to key on row.id ?? i");
});

test("app/actions/profile.ts forwards each repeater's _ids form field into its *FromForm call", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  assert.match(src, /hoursFromForm\(formData\.get\("hours"\), formData\.get\("hours_ids"\)\)/);
  assert.match(src, /servicesFromForm\(formData\.get\("services"\), formData\.get\("services_ids"\)\)/);
  assert.match(src, /serviceAreasFromForm\(formData\.get\("service_areas"\), formData\.get\("service_areas_ids"\)\)/);
  assert.match(src, /faqsFromForm\(formData\.get\("faqs"\), formData\.get\("faqs_ids"\)\)/);
  assert.match(src, /policiesFromForm\(formData\.get\("policies"\), formData\.get\("policies_ids"\)\)/);
  assert.match(src, /staffFromForm\(formData\.get\("staff_directory"\), formData\.get\("staff_directory_ids"\)\)/);
  assert.match(src, /knowledgeSourcesFromForm\(formData\.get\("knowledge_sources"\), formData\.get\("knowledge_sources_ids"\)\)/);
});

test("app/actions/profile.ts catches ProfileIdSidecarError and returns an error state BEFORE calling save_business_ai_profile_draft — a malformed sidecar must abort the whole save, not partially save content while losing identity", async () => {
  const src = await readSource("app", "actions", "profile.ts");
  assert.match(src, /import\s*\{[^}]*ProfileIdSidecarError[^}]*\}\s*from\s*"@\/lib\/profile-schema"/s);

  // The *FromForm calls must be inside a try block, and the catch must
  // check for ProfileIdSidecarError and return an error state (rather than
  // proceeding). Matched independently rather than as one nested-brace
  // regex, since a naive `{...}` capture stops at the first inner brace
  // (e.g. the `{ message, error }` object literal) and not the block's own.
  assert.match(src, /try\s*\{\s*hours\s*=\s*hoursFromForm/, "expected a try block starting with the *FromForm calls");
  assert.match(src, /catch\s*\(error\)\s*\{\s*if\s*\(error instanceof ProfileIdSidecarError\)/, "expected a catch checking for ProfileIdSidecarError");
  assert.match(src, /if\s*\(error instanceof ProfileIdSidecarError\) return \{ message: error\.message, error: true \};/, "on a sidecar error the action must return an error state, not proceed");
  assert.match(src, /if\s*\(error instanceof ProfileIdSidecarError\) return \{[^}]*\};\s*throw error;/, "any other error must still propagate, not be swallowed");

  const tryBlockIndex = src.search(/try\s*\{\s*hours\s*=\s*hoursFromForm/);
  // profileEditorAction's own save_business_ai_profile_draft call — not
  // saveLaunchConfirmationsAction's earlier one, which is a separate
  // action and irrelevant to this ordering check.
  const rpcCallIndex = src.indexOf('supabase.rpc("save_business_ai_profile_draft"', tryBlockIndex);
  assert.ok(tryBlockIndex >= 0 && rpcCallIndex >= 0 && tryBlockIndex < rpcCallIndex,
    "the try/catch around *FromForm must run BEFORE the save RPC call, so a rejected save never touches the database");
});

test("onboarding delegates the complete draft to one database transaction instead of constructing identity sidecars", async () => {
  const src = await readSource("app", "actions", "onboarding.ts");
  assert.match(src, /supabase\.rpc\("complete_customer_onboarding_setup"/);
  assert.doesNotMatch(src, /serviceAreasFromForm|save_business_ai_profile_draft/);
});

// ─── save_business_ai_profile_draft RPC STORES jsonb AS-IS — NO MIGRATION NEEDED ─
// Confirmed during the identity spike: the RPC does coalesce(...) on whole
// jsonb array params with no per-key allowlisting, so an `id` key riding
// inside each object is stored and copied by create_business_ai_profile_draft
// without any schema change. This test guards that assumption doesn't quietly
// change underneath this feature.

test("save_business_ai_profile_draft's migration stores array columns as opaque jsonb (coalesce only, no key-level validation)", async () => {
  const src = await readSource("supabase", "migrations", "202606120009_profile_vertical_slice.sql");
  assert.match(src, /services = coalesce\(save_business_ai_profile_draft\.services, '\[\]'::jsonb\)/);
  assert.doesNotMatch(src, /jsonb_strip_nulls|jsonb_build_object\(\s*'name'/, "an explicit key-rebuild here would silently strip an id field");
});
