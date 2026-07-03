export type SmsOutboundMode = "disabled" | "test_allowlist" | "production";

export function getSmsOutboundMode(value?: string): SmsOutboundMode;
export function parseSmsTestAllowlist(value?: string): string[];
export function evaluateSmsOutboundPolicy(input: {
  mode: SmsOutboundMode;
  recipient: string;
  endpointStatus: string;
  endpointCapabilities: Record<string, unknown> | null;
  serviceActive: boolean;
  entitled: boolean;
  testAllowlist: string[];
}): { allowed: boolean; reason?: string };
