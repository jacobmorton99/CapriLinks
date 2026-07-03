export function computeTwilioSignature(
  authToken: string,
  url: string,
  fields: Record<string, string>
): string;

export function verifyTwilioSignature(
  authToken: string,
  url: string,
  fields: Record<string, string>,
  signature: string
): boolean;
