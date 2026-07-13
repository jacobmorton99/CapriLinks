export type CapabilityState = "ready" | "in_progress" | "external_wait" | "action_required" | "not_ready";
export type CapabilityStatus = { state: CapabilityState; label: string };

export function getActivationCapabilityStatuses(input?: {
  phoneSetupStatus?: string | null;
  phoneDestinationReady?: boolean;
  verifications?: Array<{ scenario: string; status: string }>;
  smsCapabilities?: Record<string, unknown> | null;
}): {
  aiCalls: CapabilityStatus;
  teamNotifications: CapabilityStatus;
  leadCapture: CapabilityStatus;
  outboundSms: CapabilityStatus;
  voiceLaunchBlocked: boolean;
  smsBlocksVoiceLaunch: false;
};
