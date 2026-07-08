export function buildTelnyxSendRequestBody(args: {
  messagingProfileId: string;
  fromAddress: string;
  toAddress: string;
  body: string;
  webhookUrl: string;
}): {
  messaging_profile_id: string;
  from: string;
  to: string;
  text: string;
  webhook_url: string;
};

export type TelnyxSendOutcome =
  | { outcome: "sent"; providerMessageId: string; status: "submitted" | "sent" }
  | { outcome: "error"; category: "retryable" | "permanent" | "ambiguous"; code: string; message: string };

export function classifyTelnyxSendResponse(httpStatus: number, payload: unknown): TelnyxSendOutcome;
