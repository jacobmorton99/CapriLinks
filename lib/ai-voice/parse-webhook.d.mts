export function extractVapiMessage(body: unknown): Record<string, unknown> | null;

export type AssistantRequestFields = {
  callId: string;
  toNumber: string;
  fromNumber: string;
  phoneNumberId: string | null;
};

export function extractAssistantRequestFields(body: unknown): AssistantRequestFields | null;
export function extractMessageType(body: unknown): string | null;

export type CallEventFields = {
  callId: string;
  transcript: string | null;
  summary: string | null;
  structuredData: Record<string, unknown>;
  endedReason: string | null;
};

export function extractCallEventFields(body: unknown): CallEventFields | null;
export function classifyVapiCallFailure(endedReason: string | null):
  | "provider"
  | "application"
  | "model"
  | "tool"
  | "configuration"
  | null;
