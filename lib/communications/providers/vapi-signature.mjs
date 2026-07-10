// HMAC-SHA256 verification for Vapi server-URL webhooks, mirroring
// twilio-signature.mjs's shape (pure, real .mjs so it gets genuine unit
// tests, not just source-regex ones). Settings below are confirmed directly
// from the credential configured in the Vapi dashboard (2026-07-10), not
// guessed from docs — unlike the earlier version of this file:
//   Algorithm:            SHA256
//   Signed payload:       "{timestamp}.{rawBody}" (literal "." separator)
//   Signature encoding:   hex
//   Secret encoding:      plain text (not Base64) — used as-is as the HMAC key
//   Signature prefix:     none
//   Timestamp:            required, not optional
// Header names (x-signature / x-timestamp) live in the route, not here.
//
// Still NOT independently confirmed: the unit of the timestamp header
// (assumed milliseconds since epoch, matching Date.now() — Vapi's dashboard
// settings shown to us didn't specify the unit). If real traffic shows a
// 10-digit (seconds) timestamp instead of 13-digit (milliseconds), adjust
// isVapiTimestampFresh's comparison accordingly.

import { createHmac, timingSafeEqual } from "node:crypto";

export function computeVapiSignature(secret, timestamp, rawBody) {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}

export function verifyVapiSignature(secret, timestamp, rawBody, signature) {
  if (!secret || !timestamp || !signature) return false;
  const expected = Buffer.from(computeVapiSignature(secret, timestamp, rawBody));
  const received = Buffer.from(signature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

// Rejects a webhook whose timestamp is missing, unparseable, or outside the
// tolerance window (replay protection). Independent of signature validity —
// call this in addition to, not instead of, verifyVapiSignature: a captured
// old request replayed unmodified still carries a validly-computed
// signature (the signature only proves the timestamp+body pair wasn't
// tampered with, not that it's recent).
export function isVapiTimestampFresh(timestampHeader, options = {}) {
  const toleranceMs = options.toleranceMs ?? 5 * 60 * 1000;
  const now = options.now ?? Date.now();
  const timestampMs = Number(timestampHeader);
  if (!Number.isFinite(timestampMs)) return false;
  return Math.abs(now - timestampMs) <= toleranceMs;
}
