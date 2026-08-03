import {
  PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
  ProfileReviewRuntimeError,
  canonicalJson
} from "./contract.mjs";
import {
  detectProfileReviewVerticals,
  providerDeterministicFinding,
  runDeterministicProfileReview
} from "./rules.mjs";

export const PROFILE_REVIEW_MAX_INPUT_BYTES = 128 * 1024;
export const PROFILE_REVIEW_MAX_PROFILE_FIELDS = 500;
export const PROFILE_REVIEW_MAX_FIELD_CHARACTERS = 4_000;
export const PROFILE_REVIEW_MAX_COLLECTION_ITEMS = 100;
export const PROFILE_REVIEW_MAX_NESTING_DEPTH = 32;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

const SECRET_PATTERNS = Object.freeze([
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
  /\bsk-(?:proj-|svcacct-)?[a-z0-9_-]{16,}\b/i,
  /\bsk-ant-[a-z0-9_-]{16,}\b/i,
  /\b(?:rk|sk)_(?:live|test)_[a-z0-9]{16,}\b/i,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[opusr]_[A-Za-z0-9_]{20,}\b/,
  /\beyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\b/,
  /\b(?:api[_ -]?key|secret|token|password)\s*[:=]\s*["']?[A-Za-z0-9+/_=-]{12,}/i
]);
const SECRET_KEY_NAME_PATTERN =
  /(?:^|[_\s-])(?:api[_\s-]?key|authorization|password|private[_\s-]?key|secret|token)(?:$|[_\s-])/i;
const COMPACT_SECRET_KEY_NAME_PATTERN =
  /(?:access|refresh|bearer|session|client|openai|anthropic|stripe|private|api)(?:token|secret|key)$/i;

const SOURCE_KEYS = Object.freeze([
  "profileRevisionId",
  "businessAiProfileId",
  "organizationId",
  "locationId",
  "revisionVersion",
  "submittedAt",
  "normalizedProfile",
  "inputSnapshotSha256"
]);

const PROFILE_KEYS = Object.freeze([
  "business_name",
  "primary_goal",
  "greeting",
  "business_information",
  "hours",
  "services",
  "service_areas",
  "faqs",
  "policies",
  "staff_directory",
  "communication_rules",
  "escalation_rules",
  "lead_qualification_rules",
  "workflow_rules",
  "scheduling_rules",
  "crm_rules",
  "knowledge_sources"
]);

const SECTION_BY_PROFILE_KEY = Object.freeze({
  business_name: "business_identity",
  primary_goal: "primary_goal",
  greeting: "greeting",
  business_information: "business_identity",
  hours: "hours",
  services: "services",
  service_areas: "service_areas",
  faqs: "faqs",
  policies: "policies",
  staff_directory: "staff",
  communication_rules: "communication_rules",
  escalation_rules: "escalation_rules",
  lead_qualification_rules: "lead_qualification_rules",
  workflow_rules: "workflow_rules",
  scheduling_rules: "scheduling_rules",
  crm_rules: "crm_rules",
  knowledge_sources: "knowledge_sources"
});

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value, expected) {
  if (!isPlainObject(value)) return false;
  const actual = Object.keys(value).sort();
  const required = [...expected].sort();
  return (
    actual.length === required.length &&
    actual.every((key, index) => key === required[index])
  );
}

function utf8Bytes(value) {
  return Buffer.byteLength(value, "utf8");
}

function characterLength(value) {
  return [...String(value)].length;
}

function normalizedString(value) {
  return String(value)
    .replace(/\r\n/g, "\n")
    .trim()
    .normalize("NFC");
}

function assertBoundedNormalizedProfile(value) {
  const activeObjects = new WeakSet();

  function visit(candidate, depth) {
    if (depth > PROFILE_REVIEW_MAX_NESTING_DEPTH) {
      throw inputError(
        "input_too_large",
        "Profile Review Agent normalized profile nesting exceeds the approved limit",
        "normalized_profile_depth"
      );
    }
    if (candidate === null) return;
    if (typeof candidate === "string") {
      if (
        characterLength(candidate) >
        PROFILE_REVIEW_MAX_FIELD_CHARACTERS
      ) {
        throw inputError(
          "input_too_large",
          "Profile Review Agent profile string exceeds the approved limit",
          "normalized_profile_string_limit"
        );
      }
      return;
    }
    if (
      typeof candidate === "number" ||
      typeof candidate === "boolean"
    ) {
      throw inputError(
        "input_invalid",
        "Profile Review Agent normalized profile contains a non-text scalar",
        "normalized_profile_non_text_scalar"
      );
    }
    if (!Array.isArray(candidate) && !isPlainObject(candidate)) {
      throw inputError(
        "input_invalid",
        "Profile Review Agent normalized profile contains an unsupported value",
        "normalized_profile_value"
      );
    }
    if (activeObjects.has(candidate)) {
      throw inputError(
        "input_invalid",
        "Profile Review Agent normalized profile contains an unsupported value",
        "normalized_profile_cycle"
      );
    }
    if (
      Array.isArray(candidate) &&
      candidate.length > PROFILE_REVIEW_MAX_COLLECTION_ITEMS
    ) {
      throw inputError(
        "input_too_large",
        "Profile Review Agent profile collection exceeds the approved limit",
        "normalized_profile_collection_limit"
      );
    }

    activeObjects.add(candidate);
    if (Array.isArray(candidate)) {
      for (const item of candidate) visit(item, depth + 1);
    } else {
      for (const [key, item] of Object.entries(candidate)) {
        if (
          characterLength(key) >
          PROFILE_REVIEW_MAX_FIELD_CHARACTERS
        ) {
          throw inputError(
            "input_too_large",
            "Profile Review Agent profile string exceeds the approved limit",
            "normalized_profile_key_limit"
          );
        }
        visit(item, depth + 1);
      }
    }
    activeObjects.delete(candidate);
  }

  visit(value, 0);
}

export function containsCredentialLikeValue(value) {
  return SECRET_PATTERNS.some((pattern) => pattern.test(String(value)));
}

function containsCredentialLikeKeyName(value) {
  const normalized = String(value)
    .normalize("NFKC")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2");
  return (
    SECRET_KEY_NAME_PATTERN.test(normalized) ||
    COMPACT_SECRET_KEY_NAME_PATTERN.test(
      normalized.replace(/[_\s-]/g, "")
    )
  );
}

function redactSecrets(value, secretRefs, ref = "") {
  if (typeof value === "string") {
    const normalized = normalizedString(value);
    if (containsCredentialLikeValue(normalized)) {
      secretRefs.add(ref || "/");
      return "[REDACTED_SECRET]";
    }
    return normalized;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      redactSecrets(item, secretRefs, `${ref}/${index}`)
    );
  }
  if (isPlainObject(value)) {
    const output = {};
    const sourceKeys = Object.keys(value).sort();
    const reservedKeys = new Set(sourceKeys);
    let redactedKeyOrdinal = 0;
    for (const key of sourceKeys) {
      let safeKey = key;
      const keyContainsSecret =
        containsCredentialLikeKeyName(key) ||
        containsCredentialLikeValue(key);
      if (keyContainsSecret) {
        do {
          redactedKeyOrdinal += 1;
          safeKey = `__redacted_secret_key_${redactedKeyOrdinal}__`;
        } while (
          reservedKeys.has(safeKey) ||
          Object.hasOwn(output, safeKey)
        );
      }
      const escapedSafeKey = safeKey
        .replaceAll("~", "~0")
        .replaceAll("/", "~1");
      const safeRef = `${ref}/${escapedSafeKey}`;
      if (keyContainsSecret) secretRefs.add(safeRef);
      output[safeKey] = keyContainsSecret
        ? "[REDACTED_SECRET]"
        : redactSecrets(value[key], secretRefs, safeRef);
    }
    return output;
  }
  return value;
}

function inputError(classification, summary, validationRule) {
  return new ProfileReviewRuntimeError(classification, summary, {
    safeDetail: {
      stage: "input_validation",
      code: validationRule,
      validation_rule: validationRule,
      retryable: false
    }
  });
}

function assertSourceEnvelope(source) {
  if (!exactKeys(source, SOURCE_KEYS)) {
    throw inputError(
      "tenant_integrity_failed",
      "Profile Review Agent claimed source envelope is invalid",
      "claimed_source_shape"
    );
  }
  for (const key of [
    "profileRevisionId",
    "businessAiProfileId",
    "organizationId",
    "locationId"
  ]) {
    if (typeof source[key] !== "string" || !UUID_PATTERN.test(source[key])) {
      throw inputError(
        "tenant_integrity_failed",
        "Profile Review Agent claimed source identity is invalid",
        "claimed_source_identity"
      );
    }
  }
  if (
    !Number.isSafeInteger(source.revisionVersion) ||
    source.revisionVersion < 1 ||
    typeof source.submittedAt !== "string" ||
    !source.submittedAt.trim() ||
    Number.isNaN(Date.parse(source.submittedAt))
  ) {
    throw inputError(
      "revision_not_submitted",
      "Profile Review Agent source is not a submitted revision",
      "submitted_revision_shape"
    );
  }
  if (
    typeof source.inputSnapshotSha256 !== "string" ||
    !SHA256_PATTERN.test(source.inputSnapshotSha256)
  ) {
    throw inputError(
      "snapshot_changed",
      "Profile Review Agent source hash is invalid",
      "input_snapshot_hash_shape"
    );
  }
  if (!exactKeys(source.normalizedProfile, PROFILE_KEYS)) {
    throw inputError(
      "input_invalid",
      "Profile Review Agent normalized profile shape is invalid",
      "normalized_profile_shape"
    );
  }
}

function assertCollection(value, ref) {
  if (!Array.isArray(value)) {
    throw inputError(
      "input_invalid",
      "Profile Review Agent profile collection is invalid",
      `collection_shape:${ref}`
    );
  }
  if (value.length > PROFILE_REVIEW_MAX_COLLECTION_ITEMS) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent profile collection exceeds the approved limit",
      `collection_limit:${ref}`
    );
  }
}

function fieldState(value, ref, secretRefs) {
  if (secretRefs.has(ref)) return "redacted_secret";
  if (value === null || value === undefined || value === "") return "missing";
  return "present";
}

function fieldValue(value, state) {
  if (state === "redacted_secret") return "[REDACTED_SECRET]";
  if (state === "missing" || state === "empty_collection") return "";
  return normalizedString(value);
}

function makeField(ref, section, label, value, secretRefs) {
  if (
    value !== null &&
    value !== undefined &&
    typeof value !== "string" &&
    typeof value !== "number" &&
    typeof value !== "boolean"
  ) {
    throw inputError(
      "input_invalid",
      "Profile Review Agent profile field is not scalar",
      `field_shape:${ref}`
    );
  }
  const normalizedValue =
    typeof value === "string" ? normalizedString(value) : value;
  const state = fieldState(normalizedValue, ref, secretRefs);
  const outputValue = fieldValue(normalizedValue, state);
  if (characterLength(outputValue) > PROFILE_REVIEW_MAX_FIELD_CHARACTERS) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent profile field exceeds the approved limit",
      `field_limit:${ref}`
    );
  }
  return {
    ref,
    section,
    label,
    value_state: state,
    value: outputValue
  };
}

function addCollectionSentinel(fields, ref, section, label, collection) {
  if (collection.length === 0) {
    fields.push({
      ref,
      section,
      label,
      value_state: "empty_collection",
      value: ""
    });
  }
}

function objectItem(value, ref) {
  if (!isPlainObject(value)) {
    throw inputError(
      "input_invalid",
      "Profile Review Agent profile item is invalid",
      `item_shape:${ref}`
    );
  }
  return value;
}

function addObjectCollection({
  fields,
  profile,
  secretRefs,
  key,
  section,
  label,
  scalarFields
}) {
  const collection = profile[key];
  assertCollection(collection, `/${key}`);
  addCollectionSentinel(fields, `/${key}`, section, label, collection);
  collection.forEach((rawItem, index) => {
    const item = objectItem(rawItem, `/${key}/${index}`);
    for (const scalar of scalarFields) {
      fields.push(
        makeField(
          `/${key}/${index}/${scalar.key}`,
          section,
          `${label} ${index + 1} ${scalar.label}`,
          item[scalar.key] ?? "",
          secretRefs
        )
      );
    }
  });
}

function addStringCollection({
  fields,
  profile,
  secretRefs,
  key,
  section,
  label
}) {
  const collection = profile[key];
  assertCollection(collection, `/${key}`);
  addCollectionSentinel(fields, `/${key}`, section, label, collection);
  collection.forEach((value, index) => {
    fields.push(
      makeField(
        `/${key}/${index}`,
        section,
        `${label} ${index + 1}`,
        value,
        secretRefs
      )
    );
  });
}

function pointerRootKey(ref) {
  const segment = ref.split("/")[1] ?? "";
  return segment.replaceAll("~1", "/").replaceAll("~0", "~");
}

function addExcludedSecretFields(
  fields,
  sourceSecretRefs,
  normalizedProfile
) {
  const includedRefs = new Set(fields.map((field) => field.ref));
  const safeSecretRefs = new Set();
  const snapshotSentinels = {};
  let excludedSecretOrdinal = 0;
  for (const sourceRef of [...sourceSecretRefs].sort()) {
    if (includedRefs.has(sourceRef)) {
      safeSecretRefs.add(sourceRef);
      continue;
    }
    let safeRef;
    do {
      excludedSecretOrdinal += 1;
      safeRef =
        `/__redacted_excluded_secret__/${excludedSecretOrdinal}`;
    } while (includedRefs.has(safeRef));
    fields.push({
      ref: safeRef,
      section:
        SECTION_BY_PROFILE_KEY[pointerRootKey(sourceRef)] ??
        "business_identity",
      label: "Redacted credential-like content",
      value_state: "redacted_secret",
      value: "[REDACTED_SECRET]"
    });
    includedRefs.add(safeRef);
    safeSecretRefs.add(safeRef);
    snapshotSentinels[String(excludedSecretOrdinal)] =
      "[REDACTED_SECRET]";
  }
  if (excludedSecretOrdinal > 0) {
    normalizedProfile.__redacted_excluded_secret__ =
      snapshotSentinels;
  }
  return safeSecretRefs;
}

function buildProfileFields(profile, secretRefs) {
  const fields = [
    makeField(
      "/business_name",
      "business_identity",
      "Business name",
      profile.business_name,
      secretRefs
    ),
    makeField(
      "/primary_goal",
      "primary_goal",
      "Primary goal",
      profile.primary_goal,
      secretRefs
    ),
    makeField(
      "/greeting",
      "greeting",
      "Greeting",
      profile.greeting,
      secretRefs
    )
  ];

  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "hours",
    section: "hours",
    label: "Hours",
    scalarFields: [
      { key: "day", label: "day" },
      { key: "value", label: "schedule" }
    ]
  });
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "services",
    section: "services",
    label: "Service",
    scalarFields: [
      { key: "name", label: "name" },
      { key: "description", label: "description", optional: true }
    ]
  });
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "service_areas",
    section: "service_areas",
    label: "Service area",
    scalarFields: [{ key: "name", label: "name" }]
  });
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "faqs",
    section: "faqs",
    label: "FAQ",
    scalarFields: [
      { key: "question", label: "question" },
      { key: "answer", label: "answer" }
    ]
  });
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "policies",
    section: "policies",
    label: "Policy",
    scalarFields: [
      { key: "name", label: "name" },
      { key: "description", label: "description", optional: true }
    ]
  });
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "staff_directory",
    section: "staff",
    label: "Staff",
    // Email, phone, and item identifiers are deliberately excluded.
    scalarFields: [
      { key: "name", label: "name" },
      { key: "role", label: "role", optional: true }
    ]
  });
  for (const [key, section, label] of [
    ["communication_rules", "communication_rules", "Communication rule"],
    ["escalation_rules", "escalation_rules", "Escalation rule"],
    [
      "lead_qualification_rules",
      "lead_qualification_rules",
      "Lead qualification rule"
    ],
    ["workflow_rules", "workflow_rules", "Workflow rule"],
    ["scheduling_rules", "scheduling_rules", "Scheduling rule"],
    ["crm_rules", "crm_rules", "CRM rule"]
  ]) {
    addStringCollection({
      fields,
      profile,
      secretRefs,
      key,
      section,
      label
    });
  }
  addObjectCollection({
    fields,
    profile,
    secretRefs,
    key: "knowledge_sources",
    section: "knowledge_sources",
    label: "Knowledge source",
    // URLs, contents, priority, and item identifiers are deliberately excluded.
    scalarFields: [
      { key: "name", label: "name" },
      { key: "type", label: "type", optional: true },
      { key: "status", label: "status", optional: true }
    ]
  });

  // Some source properties (for example staff contact details, item
  // identifiers, knowledge-source URLs, and knowledge contents) are
  // intentionally excluded from the provider projection. If one contains a
  // credential-like value, create an opaque provider-only reference and a
  // fixed redaction marker so deterministic validation cannot silently miss
  // the secret. No source value, identifier, arbitrary object-key path, or
  // source-derived label is exposed.
  const safeSecretRefs = addExcludedSecretFields(
    fields,
    secretRefs,
    profile
  );

  if (fields.length > PROFILE_REVIEW_MAX_PROFILE_FIELDS) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent provider field count exceeds the approved limit",
      "profile_field_count"
    );
  }
  return { fields, safeSecretRefs };
}

export function prepareProfileReviewInput(source) {
  assertSourceEnvelope(source);
  assertBoundedNormalizedProfile(source.normalizedProfile);

  const preRedactionCanonical = canonicalJson(source.normalizedProfile);
  if (utf8Bytes(preRedactionCanonical) > PROFILE_REVIEW_MAX_INPUT_BYTES) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent normalized profile exceeds the approved limit",
      "normalized_profile_bytes"
    );
  }
  // The lease-bound SQL loader already recomputes the authoritative hash from
  // PostgreSQL jsonb, and record/mark/complete recheck it again. Do not
  // reserialize parsed JSON here: JavaScript cannot preserve PostgreSQL jsonb
  // numeric lexical scale or its bytewise C key order for every Unicode key.
  // The runtime instead binds the loader-returned hash to the claimed run.

  const secretRefs = new Set();
  const redactedProfile = redactSecrets(
    source.normalizedProfile,
    secretRefs
  );
  const {
    fields: profileFields,
    safeSecretRefs
  } = buildProfileFields(redactedProfile, secretRefs);
  const verticals = detectProfileReviewVerticals(profileFields);
  const deterministicFindings = runDeterministicProfileReview(
    profileFields,
    verticals
  );
  if (deterministicFindings.length > 50) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent deterministic finding count exceeds the approved limit",
      "deterministic_finding_count"
    );
  }
  const providerProjection = {
    input_schema_version: PROFILE_REVIEW_INPUT_SCHEMA_VERSION,
    verticals,
    profile_fields: profileFields,
    deterministic_findings: deterministicFindings.map(
      providerDeterministicFinding
    )
  };
  if (
    utf8Bytes(canonicalJson(providerProjection)) >
    PROFILE_REVIEW_MAX_INPUT_BYTES
  ) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent provider projection exceeds the approved limit",
      "provider_projection_bytes"
    );
  }

  const normalizedSnapshot = {
    profileRevisionId: source.profileRevisionId,
    businessAiProfileId: source.businessAiProfileId,
    organizationId: source.organizationId,
    locationId: source.locationId,
    revisionVersion: source.revisionVersion,
    submittedAt: source.submittedAt,
    normalizedProfile: redactedProfile,
    inputSnapshotSha256: source.inputSnapshotSha256
  };
  if (
    utf8Bytes(canonicalJson(normalizedSnapshot)) >
    PROFILE_REVIEW_MAX_INPUT_BYTES
  ) {
    throw inputError(
      "input_too_large",
      "Profile Review Agent normalized snapshot exceeds the approved limit",
      "normalized_snapshot_bytes"
    );
  }
  const fieldMap = new Map(
    profileFields.map((field) => [field.ref, field])
  );

  return Object.freeze({
    normalizedSnapshot,
    providerProjection,
    profileFields,
    fieldMap,
    verticals,
    deterministicFindings,
    secretFieldRefs: Object.freeze([...safeSecretRefs].sort())
  });
}
