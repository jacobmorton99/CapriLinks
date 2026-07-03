export type SmsWebhookFields = Record<string, string>;

export {
  ProviderDispatchError as SmsProviderError,
  type CommunicationProviderAdapter as SmsProvider,
  type OutboundMessageCommand as SmsSendRequest,
  type OutboundMessageResult as SmsSendResult,
  type ProviderErrorCategory as SmsProviderErrorCategory
} from "./contracts";
