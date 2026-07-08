import { createPublicKey, verify as verifyEd25519 } from "node:crypto";

const DEFAULT_TOLERANCE_SECONDS = 300;

function toBase64Url(base64) {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function buildEd25519PublicKey(publicKeyBase64) {
  return createPublicKey({
    key: { kty: "OKP", crv: "Ed25519", x: toBase64Url(publicKeyBase64) },
    format: "jwk"
  });
}

export function computeTelnyxSignedPayload(timestamp, rawBody) {
  return `${timestamp}|${rawBody}`;
}

export function verifyTelnyxSignature(publicKeyBase64, rawBody, timestamp, signatureBase64, toleranceSeconds = DEFAULT_TOLERANCE_SECONDS) {
  if (!publicKeyBase64 || !timestamp || !signatureBase64) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) return false;

  let signature;
  let publicKey;
  try {
    signature = Buffer.from(signatureBase64, "base64");
    publicKey = buildEd25519PublicKey(publicKeyBase64);
  } catch {
    return false;
  }

  const signedPayload = Buffer.from(computeTelnyxSignedPayload(timestamp, rawBody), "utf8");
  try {
    return verifyEd25519(null, signedPayload, publicKey, signature);
  } catch {
    return false;
  }
}
