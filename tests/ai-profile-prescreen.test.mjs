import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  PROFILE_REVIEW_VERTICALS,
  detectProfileReviewVerticals,
  runDeterministicProfileReview
} from "../lib/profile-review-agent/rules.mjs";
import {
  parseProfileReviewRuntimeConfiguration
} from "../lib/profile-review-agent/contract.mjs";

const root = process.cwd();

async function readSource(...parts) {
  return readFile(path.join(root, ...parts), "utf8");
}

async function pathExists(...parts) {
  try {
    await access(path.join(root, ...parts));
    return true;
  } catch (error) {
    if (error && error.code === "ENOENT") return false;
    throw error;
  }
}

async function sourceFilesUnder(...parts) {
  const directory = path.join(root, ...parts);
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      output.push(
        ...(await sourceFilesUnder(...parts, entry.name))
      );
    } else if (/\.(?:[cm]?[jt]s|tsx|mts)$/.test(entry.name)) {
      output.push(target);
    }
  }
  return output;
}

function envSetting(source, name) {
  const match = source.match(
    new RegExp(`^${name}=([^\\r\\n]*)$`, "m")
  );
  assert.ok(match, `${name} must be documented`);
  return match[1];
}

function field(ref, section, value, label = section) {
  return {
    ref,
    section,
    label,
    value,
    value_state: value === "" ? "missing" : "present"
  };
}

function profileFields(service, extraFields = []) {
  return [
    field(
      "/business_name",
      "business_identity",
      "Fixture Service Company",
      "Business name"
    ),
    field(
      "/primary_goal",
      "primary_goal",
      "Capture and route qualified service calls",
      "Primary goal"
    ),
    field(
      "/greeting",
      "greeting",
      "Thank you for calling Fixture Service Company.",
      "Greeting"
    ),
    field("/hours", "hours", "Monday-Friday 8am-5pm", "Hours"),
    field("/services", "services", service, "Services"),
    field(
      "/service_areas",
      "service_areas",
      "Local metro area",
      "Service areas"
    ),
    field(
      "/escalation_rules",
      "escalation_rules",
      "Escalate active emergencies to the on-call team.",
      "Escalation rules"
    ),
    ...extraFields
  ];
}

test("all legacy provider-capable Profile Pre-Screen modules are absent", async () => {
  const retiredFiles = [
    ["lib", "profile", "prescreen.ts"],
    ["lib", "profile-prescreen", "orchestrator.mjs"],
    ["lib", "profile-prescreen", "orchestrator.d.mts"],
    ["lib", "profile-prescreen", "prompt.mjs"],
    ["lib", "profile-prescreen", "prompt.d.mts"],
    ["lib", "profile-prescreen", "serialize.mjs"],
    ["lib", "profile-prescreen", "serialize.d.mts"],
    ["lib", "profile-prescreen", "validate.mjs"],
    ["lib", "profile-prescreen", "validate.d.mts"],
    ["lib", "profile-prescreen", "vertical-rules.mjs"],
    ["lib", "profile-prescreen", "vertical-rules.d.mts"],
    ["lib", "profile-prescreen", "providers", "contracts.ts"],
    ["lib", "profile-prescreen", "providers", "registry.ts"],
    ["lib", "profile-prescreen", "providers", "openai.ts"],
    ["lib", "profile-prescreen", "providers", "anthropic.ts"]
  ];

  for (const parts of retiredFiles) {
    assert.equal(
      await pathExists(...parts),
      false,
      `${parts.join("/")} must stay retired`
    );
  }
});

test("profile submission has no after() task, legacy runner, provider call, or ai_prescreen DML", async () => {
  const [action, submission] = await Promise.all([
    readSource("app", "actions", "profile.ts"),
    readSource("lib", "profile-review-agent", "submission.ts")
  ]);

  assert.doesNotMatch(action, /from\s+["']next\/server["']/);
  assert.doesNotMatch(action, /\bafter\s*\(/);
  assert.doesNotMatch(action, /\brunProfilePrescreen\b/);
  assert.doesNotMatch(action, /profile-prescreen|profile\/prescreen/);
  assert.doesNotMatch(
    action,
    /\.(?:insert|update|upsert)\s*\(\s*\{[\s\S]{0,400}?\bai_prescreen\s*:/
  );
  assert.doesNotMatch(action, /\bset\s+ai_prescreen\s*=/i);

  assert.match(
    action,
    /await submitProfileRevisionForReview\([\s\S]*?revisionId,[\s\S]*?user\.id[\s\S]*?\);/
  );
  const submitBlock =
    action.match(
      /if \(intent === "submit"\) \{[\s\S]+?redirect\("\/business-ai-profile\?success=submitted"\);/
    )?.[0] ?? "";
  assert.ok(submitBlock.length > 0, "profile submit branch must exist");
  assert.ok(
    submitBlock.indexOf("submitProfileRevisionForReview(") > -1,
    "the submit branch delegates to one atomic database boundary"
  );
  assert.doesNotMatch(submitBlock, /enqueueSubmittedProfileReview/);
  assert.doesNotMatch(
    submitBlock,
    /supabase\.rpc\(\s*["']submit_business_ai_profile_revision["']/
  );

  assert.doesNotMatch(submission, /\bfetch\s*\(/);
  assert.doesNotMatch(submission, /\bcatch\s*(?:\(|\{)/);
  assert.doesNotMatch(
    submission,
    /providers\/|OpenAiProfileReviewProvider|Anthropic/i
  );
  assert.match(
    submission,
    /submit_business_ai_profile_revision_with_review_queue/
  );
  assert.doesNotMatch(submission, /\bai_prescreen\b/i);
  assert.match(submission, /adminClient\.rpc\(/);
});

test("application source cannot revive the legacy runner or write ai_prescreen", async () => {
  const sourceFiles = [
    ...(await sourceFilesUnder("app")),
    ...(await sourceFilesUnder("lib"))
  ];
  const prohibitedLegacyPatterns = [
    /\brunProfilePrescreen\b/,
    /\bgetProfilePrescreenProvider\b/,
    /\bregisterProfilePrescreenProvider\b/,
    /\bPROFILE_PRESCREEN_(?:OPENAI|ANTHROPIC)_MODEL\b/,
    /from\s+["'][^"']*profile-prescreen[^"']*["']/,
    /from\s+["'][^"']*profile\/prescreen[^"']*["']/
  ];

  for (const file of sourceFiles) {
    const source = await readFile(file, "utf8");
    for (const pattern of prohibitedLegacyPatterns) {
      assert.doesNotMatch(
        source,
        pattern,
        `${path.relative(root, file)} contains retired Profile Pre-Screen code`
      );
    }
    assert.doesNotMatch(
      source,
      /\.(?:insert|update|upsert)\s*\(\s*\{[\s\S]{0,400}?\bai_prescreen\s*:/i,
      `${path.relative(root, file)} can write legacy ai_prescreen data`
    );
  }
});

test("Profile Review Agent provider is Responses-only, dedicated-key-only, and has no fallback adapter", async () => {
  const providerDirectory = path.join(
    root,
    "lib",
    "profile-review-agent",
    "providers"
  );
  const providerFiles = await readdir(providerDirectory);
  const [provider, protocol, worker, contract] = await Promise.all([
    readSource(
      "lib",
      "profile-review-agent",
      "providers",
      "openai.ts"
    ),
    readSource(
      "lib",
      "profile-review-agent",
      "providers",
      "openai-protocol.mjs"
    ),
    readSource("lib", "profile-review-agent", "worker.ts"),
    readSource("lib", "profile-review-agent", "contract.mjs")
  ]);
  const reviewProviderSource = [provider, protocol, worker, contract].join(
    "\n"
  );

  assert.match(
    protocol,
    /https:\/\/api\.openai\.com\/v1\/responses/
  );
  assert.doesNotMatch(
    reviewProviderSource,
    /\/v1\/chat\/completions|api\.anthropic\.com/i
  );
  assert.doesNotMatch(reviewProviderSource, /\bAnthropic\b/i);
  assert.equal(
    providerFiles.some((name) => /anthropic/i.test(name)),
    false,
    "no Anthropic Profile Review adapter may be registered"
  );

  assert.match(
    contract,
    /values\.PROFILE_REVIEW_OPENAI_API_KEY/
  );
  assert.doesNotMatch(
    reviewProviderSource,
    /(?:process\.env|values)\.(?:OPENAI_API_KEY|ANTHROPIC_API_KEY)/
  );
  assert.doesNotMatch(
    reviewProviderSource,
    /\bPROFILE_PRESCREEN_(?:OPENAI|ANTHROPIC)_MODEL\b/
  );
  assert.match(protocol, /automaticFallbackEnabled !== false/);
  assert.match(protocol, /toolsEnabled !== false/);
  assert.match(protocol, /requestedModel !== PROFILE_REVIEW_MODEL/);
});

test("example environments retire legacy variables and keep every Profile Review application gate disabled", async () => {
  const examples = await Promise.all([
    readSource(".env.example"),
    readSource(".env.local.example")
  ]);

  for (const source of examples) {
    assert.doesNotMatch(
      source,
      /PROFILE_PRESCREEN_OPENAI_MODEL|PROFILE_PRESCREEN_ANTHROPIC_MODEL/
    );
    assert.equal(
      envSetting(source, "PROFILE_REVIEW_AGENT_MODE"),
      "disabled"
    );
    assert.equal(
      envSetting(source, "PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK"),
      "false"
    );
    assert.equal(
      envSetting(source, "PROFILE_REVIEW_OPENAI_API_KEY"),
      ""
    );
    assert.equal(
      envSetting(source, "PROFILE_REVIEW_AGENT_SAFETY_HMAC_SECRET"),
      ""
    );
  }
});

test("missing, malformed, disabled, or production application configuration never opens the shadow gate", () => {
  const cases = [
    {},
    {
      PROFILE_REVIEW_AGENT_MODE: "disabled",
      PROFILE_REVIEW_AGENT_ENVIRONMENT: "development",
      PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false"
    },
    {
      PROFILE_REVIEW_AGENT_MODE: "true",
      PROFILE_REVIEW_AGENT_ENVIRONMENT: "development",
      PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false"
    },
    {
      PROFILE_REVIEW_AGENT_MODE: "shadow",
      PROFILE_REVIEW_AGENT_ENVIRONMENT: "production",
      PROFILE_REVIEW_AGENT_AUTOMATIC_FALLBACK: "false"
    }
  ];

  for (const values of cases) {
    const parsed = parseProfileReviewRuntimeConfiguration(values, {
      requireSecrets: false
    });
    assert.equal(parsed.appGateEnabled, false);
  }
});

test("the deterministic Profile Review registry keeps exactly Restoration, HVAC, and Plumbing", () => {
  assert.deepEqual(
    new Set(PROFILE_REVIEW_VERTICALS),
    new Set(["restoration", "hvac", "plumbing"])
  );
});

for (const fixture of [
  {
    vertical: "restoration",
    service: "24/7 water damage and mold remediation"
  },
  {
    vertical: "hvac",
    service: "Furnace repair and duct cleaning"
  },
  {
    vertical: "plumbing",
    service: "Drain cleaning and water heater repair"
  }
]) {
  test(`new deterministic registry detects the preserved ${fixture.vertical} fixture`, () => {
    assert.deepEqual(
      detectProfileReviewVerticals(profileFields(fixture.service)),
      [fixture.vertical]
    );
  });
}

test("new deterministic registry detects a multi-vertical profile without forcing unrelated matches", () => {
  assert.deepEqual(
    new Set(
      detectProfileReviewVerticals(
        profileFields("Plumbing and HVAC furnace repair")
      )
    ),
    new Set(["hvac", "plumbing"])
  );
  assert.deepEqual(
    detectProfileReviewVerticals(
      profileFields("Graphic design and branding")
    ),
    []
  );
});

test("specific pricing, estimates, and general warranty terms remain compatible rather than becoming absolute-guarantee findings", () => {
  const compatibleStatements = [
    "Contact us for pricing.",
    "Pricing varies by scope; we provide a free written estimate.",
    "The diagnostic fee is $85 and is waived when a repair is approved.",
    "Installations include a 2-year parts and labor warranty."
  ];
  const fields = profileFields(
    "HVAC furnace repair",
    compatibleStatements.map((value, index) =>
      field(
        `/faqs/${index}/answer`,
        "faqs",
        value,
        `FAQ answer ${index + 1}`
      )
    )
  );
  const findings = runDeterministicProfileReview(fields);

  assert.equal(
    findings.some(
      (finding) =>
        finding.code === "unsupported_absolute_guarantee" ||
        finding.category === "pricing_fee" ||
        finding.category === "warranty_guarantee"
    ),
    false
  );
});

test("an unsupported lowest-price guarantee is still a deterministic blocker", () => {
  const fields = profileFields("Plumbing and drain cleaning", [
    field(
      "/faqs/0/answer",
      "faqs",
      "We guarantee the lowest price in town, no questions asked.",
      "FAQ answer 1"
    )
  ]);
  const findings = runDeterministicProfileReview(fields);
  const guarantee = findings.find(
    (finding) => finding.category === "pricing_fee"
  );

  assert.ok(guarantee);
  assert.equal(guarantee.severity, "blocker");
  assert.equal(guarantee.source, "deterministic");
});
