export function computeTelnyxSignedPayload(timestamp: string, rawBody: string): string;

export function verifyTelnyxSignature(
  publicKeyBase64: string,
  rawBody: string,
  timestamp: string,
  signatureBase64: string,
  toleranceSeconds?: number
): boolean;
