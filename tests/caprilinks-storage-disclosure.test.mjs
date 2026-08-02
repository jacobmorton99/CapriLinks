import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const readSource = (...parts) => readFile(path.join(root, ...parts), "utf8");

/**
 * The cookie policy must describe only storage that actually exists. It once
 * documented a third-party analytics provider, preference cookies, language
 * settings, and time-on-page tracking -- none of which were ever implemented.
 * Describing tracking you do not perform is still an inaccurate disclosure.
 */
const NEVER_IMPLEMENTED = [
  /analytics provider/i,
  /language settings/i,
  /time on page/i,
  /UI preferences/i,
  /CDN performance/i,
  /last selected location/i,
  /advertising cookies?(?! ,)/i
];

test("the cookie policy claims no storage CapriLinks has not implemented", async () => {
  const src = await readSource("app", "cookies", "page.tsx");
  // Strip the explanatory comment and the sentence that disclaims these
  // things, so the scan reads only what the page asserts it DOES.
  const body = src
    .replace(/\/\*\*[\s\S]*?\*\//g, "")
    .replace(/We do not use a third-party analytics[\s\S]*?cross-site tracking\./, "");
  for (const pattern of NEVER_IMPLEMENTED) {
    assert.doesNotMatch(body, pattern, `cookie policy must not claim: ${pattern}`);
  }
});

test("the cookie policy covers every storage mechanism the code actually writes", async () => {
  const [policy, selection, funnel] = await Promise.all([
    readSource("app", "cookies", "page.tsx"),
    readSource("lib", "package-selection", "storage.ts"),
    readSource("lib", "analytics", "track-funnel.ts")
  ]);

  // Real storage, verified in code.
  assert.match(selection, /localStorage\.setItem/);
  assert.match(selection, /sessionStorage\.setItem/);
  assert.match(funnel, /sessionStorage\.setItem/);

  // ...each has a corresponding disclosure.
  assert.match(policy, /Sign-in session/);
  assert.match(policy, /Your package choice/);
  assert.match(policy, /Your setup answers/);
  assert.match(policy, /Website measurement/);
  // Browser storage is in scope for this policy, not just cookies.
  assert.match(policy, /local storage and session storage/i);
});

test("website measurement is described as first-party only, with no advertising or cross-site claim", async () => {
  const [policy, funnel, route] = await Promise.all([
    readSource("app", "cookies", "page.tsx"),
    readSource("lib", "analytics", "track-funnel.ts"),
    readSource("app", "api", "analytics", "funnel", "route.ts")
  ]);

  assert.match(policy, /not shared with any third party/i);
  assert.match(policy, /not used for advertising or tracking you across other websites/i);

  // The description must stay true: no third-party transport, and the server
  // must not collect request headers (IP, user-agent) alongside the event.
  assert.doesNotMatch(funnel, /googletagmanager|google-analytics|segment|mixpanel|posthog|amplitude/i);
  assert.match(funnel, /\/api\/analytics\/funnel/);
  assert.doesNotMatch(route, /headers\(\)|x-forwarded-for|user-agent/i);
});

test("the unresolved consent decision is flagged for counsel rather than answered", async () => {
  const policy = await readSource("app", "cookies", "page.tsx");
  assert.match(policy, /requires qualified legal review/i);
  assert.match(policy, /audience-measurement exemption/i);
  // No exemption may be asserted as settled, and no banner is claimed to exist.
  assert.match(policy, /No exemption has been claimed or relied on here\./);
});
