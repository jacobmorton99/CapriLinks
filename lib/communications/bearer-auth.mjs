import { createHash, timingSafeEqual } from "node:crypto";

function digest(value) {
  return createHash("sha256").update(value, "utf8").digest();
}

export function isBearerTokenAuthorized(authorizationHeader, configuredSecret) {
  if (!configuredSecret || !authorizationHeader) return false;

  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader);
  if (!match) return false;

  return timingSafeEqual(digest(configuredSecret), digest(match[1]));
}
