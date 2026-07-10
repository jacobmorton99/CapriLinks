export function computeVapiSignature(secret: string, timestamp: string, rawBody: string): string;
export function verifyVapiSignature(
  secret: string,
  timestamp: string | null | undefined,
  rawBody: string,
  signature: string | null | undefined
): boolean;
export function isVapiTimestampFresh(
  timestampHeader: string | null | undefined,
  options?: { toleranceMs?: number; now?: number }
): boolean;
