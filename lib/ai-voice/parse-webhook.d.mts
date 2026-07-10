export function extractVapiMessage(body: unknown): Record<string, unknown> | null;

export type AssistantRequestFields = {
  callId: string;
  toNumber: string;
  fromNumber: string;
  phoneNumberId: string | null;
};

export function extractAssistantRequestFields(body: unknown): AssistantRequestFields | null;
export function extractMessageType(body: unknown): string | null;
