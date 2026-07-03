import { createHmac, timingSafeEqual } from "node:crypto";

export function computeTwilioSignature(authToken, url, fields) {
  const payload = Object.keys(fields)
    .sort()
    .reduce((value, key) => `${value}${key}${fields[key]}`, url);
  return createHmac("sha1", authToken).update(payload, "utf8").digest("base64");
}

export function verifyTwilioSignature(authToken, url, fields, signature) {
  const expected = Buffer.from(computeTwilioSignature(authToken, url, fields));
  const received = Buffer.from(signature ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
