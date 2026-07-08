import "server-only";

import { buildTelnyxSendRequestBody, classifyTelnyxSendResponse } from "./telnyx-messages.mjs";
import { verifyTelnyxSignature } from "./telnyx-signature.mjs";
import {
  ProviderDispatchError,
  type CommunicationProviderAdapter,
  type OutboundMessageCommand,
  type OutboundMessageResult
} from "./contracts";

export class TelnyxSmsProvider implements CommunicationProviderAdapter {
  readonly key = "telnyx";
  readonly channels = ["sms"] as const;

  constructor(
    readonly accountReference: string,
    private readonly apiKey: string,
    private readonly webhookPublicKey: string
  ) {}

  static fromEnvironment() {
    const messagingProfileId = process.env.TELNYX_MESSAGING_PROFILE_ID;
    const apiKey = process.env.TELNYX_API_KEY;
    const webhookPublicKey = process.env.TELNYX_PUBLIC_KEY;
    if (!messagingProfileId || !apiKey || !webhookPublicKey) {
      throw new Error("Telnyx server credentials are not configured");
    }
    return new TelnyxSmsProvider(messagingProfileId, apiKey, webhookPublicKey);
  }

  verifyWebhook(rawBody: string, timestamp: string, signature: string) {
    return verifyTelnyxSignature(this.webhookPublicKey, rawBody, timestamp, signature);
  }

  async sendMessage(request: OutboundMessageCommand): Promise<OutboundMessageResult> {
    if (request.channel !== "sms") {
      throw new ProviderDispatchError("Telnyx SMS adapter does not support this channel", "permanent", "unsupported_channel");
    }

    const requestBody = buildTelnyxSendRequestBody({
      messagingProfileId: this.accountReference,
      fromAddress: request.fromAddress,
      toAddress: request.toAddress,
      body: request.body,
      webhookUrl: getTelnyxStatusCallbackUrl()
    });

    let response: Response;
    try {
      response = await fetch("https://api.telnyx.com/v2/messages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(requestBody)
      });
    } catch (error) {
      throw new ProviderDispatchError(
        error instanceof Error ? error.message : "Telnyx request did not complete",
        "ambiguous",
        "network_error"
      );
    }

    const payload = await response.json().catch(() => ({}));
    const outcome = classifyTelnyxSendResponse(response.status, payload);
    if (outcome.outcome === "error") throw new ProviderDispatchError(outcome.message, outcome.category, outcome.code);

    return { providerMessageId: outcome.providerMessageId, status: outcome.status };
  }
}

export function getTelnyxStatusCallbackUrl() {
  const baseUrl = process.env.TELNYX_WEBHOOK_BASE_URL;
  if (!baseUrl) throw new Error("TELNYX_WEBHOOK_BASE_URL is required to send SMS");
  return new URL("/api/webhooks/communications/telnyx/status", baseUrl).toString();
}
