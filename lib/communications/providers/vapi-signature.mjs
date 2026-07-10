// HMAC-SHA256 verification for Vapi server-URL webhooks, mirroring
// twilio-signature.mjs's shape (pure, real .mjs so it gets genuine unit
// tests, not just source-regex ones). Vapi's own docs describe HMAC as
// configurable per credential (algorithm, signature header, optional
// timestamp header) rather than one fixed global mechanism the way Twilio's
// (always HMAC-SHA1 over URL+params) or Telnyx's (always Ed25519) are — so
// the exact header name(s) and payload construction Vapi actually sends for
// a given configured credential MUST be confirmed against one real captured
// webhook before this is trusted in production. This module implements the
// documented default (HMAC-SHA256 over the raw request body, hex digest,
// constant-time comparison) plus a composable timestamp-freshness check for
// replay protection — verify the exact header names in
// VAPI_SIGNATURE_HEADER/VAPI_TIMESTAMP_HEADER usage at the call site once
// confirmed live, rather than assuming this file's defaults are final.

import { createHmac, timingSafeEqual } from "node:crypto";

export function computeVapiSignature(secret, rawBody) {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyVapiSignature(secret, rawBody, signature) {
  if (!secret || !signature) return false;
  const expected = Buffer.from(computeVapiSignature(secret, rawBody));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

// Rejects a webhook whose timestamp is missing, unparseable, or outside the
// tolerance window (replay protection) — independent of signature validity,
// since a captured-and-replayed request would still carry a valid signature.
export function isVapiTimestampFresh(timestampHeader, options = {}) {
  const toleranceMs = options.toleranceMs ?? 5 * 60 * 1000;
  const now = options.now ?? Date.now();
  const timestampMs = Number(timestampHeader);
  if (!Number.isFinite(timestampMs)) return false;
  return Math.abs(now - timestampMs) <= toleranceMs;
}
