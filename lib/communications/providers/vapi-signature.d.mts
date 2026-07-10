export function computeVapiSignature(secret: string, rawBody: string): string;
export function verifyVapiSignature(secret: string, rawBody: string, signature: string | null | undefined): boolean;
export function isVapiTimestampFresh(
  timestampHeader: string | null | undefined,
  options?: { toleranceMs?: number; now?: number }
): boolean;
