import type { Database, Json } from "@/lib/supabase/database.types";

export type CommunicationChannel = Database["public"]["Enums"]["conversation_channel"];
export type DeliveryAttemptStatus = Database["public"]["Enums"]["delivery_attempt_status"];

export type ProviderErrorCategory = "retryable" | "permanent" | "ambiguous";

export class ProviderDispatchError extends Error {
  constructor(
    message: string,
    readonly category: ProviderErrorCategory,
    readonly code?: string
  ) {
    super(message);
    this.name = "ProviderDispatchError";
  }
}

export type InboundMessageCommand = {
  channel: "sms";
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  providerMessageId: string;
  fromAddress: string;
  toAddress: string;
  body: string;
  payloadDigest: string;
  sanitizedPayload: Json;
};

export type MissedCallCommand = {
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  providerCallId: string;
  fromAddress: string;
  toAddress: string;
  callStatus: string;
  payloadDigest: string;
  sanitizedPayload: Json;
};

export type DeliveryReceiptCommand = {
  channel: "sms";
  providerKey: string;
  providerAccountReference: string;
  externalEventId: string;
  providerMessageId: string;
  status: DeliveryAttemptStatus;
  payloadDigest: string;
  errorCode?: string;
  errorDetail?: string;
  sanitizedPayload: Json;
};

export type OutboundMessageCommand = {
  channel: CommunicationChannel;
  fromAddress: string;
  toAddress: string;
  body: string;
};

export type OutboundMessageResult = {
  providerMessageId: string;
  status: "submitted" | "sent";
};

export interface CommunicationProviderAdapter {
  readonly key: string;
  readonly accountReference: string;
  readonly channels: readonly CommunicationChannel[];
  sendMessage(command: OutboundMessageCommand): Promise<OutboundMessageResult>;
}
