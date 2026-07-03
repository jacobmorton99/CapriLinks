import "server-only";

import { verifyTwilioSignature } from "./twilio-signature.mjs";
import {
  ProviderDispatchError,
  type CommunicationProviderAdapter,
  type OutboundMessageCommand,
  type OutboundMessageResult,
} from "./contracts";
import {
  type SmsWebhookFields
} from "./types";

type TwilioMessageResponse = {
  sid?: string;
  status?: string;
  code?: number;
  message?: string;
};

export class TwilioSmsProvider implements CommunicationProviderAdapter {
  readonly key = "twilio";
  readonly channels = ["sms"] as const;

  constructor(
    readonly accountReference: string,
    private readonly authToken: string
  ) {}

  static fromEnvironment() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    if (!accountSid || !authToken) throw new Error("Twilio server credentials are not configured");
    return new TwilioSmsProvider(accountSid, authToken);
  }

  verifyWebhook(url: string, fields: SmsWebhookFields, signature: string) {
    return verifyTwilioSignature(this.authToken, url, fields, signature);
  }

  async sendMessage(request: OutboundMessageCommand): Promise<OutboundMessageResult> {
    if (request.channel !== "sms") {
      throw new ProviderDispatchError("Twilio SMS adapter does not support this channel", "permanent", "unsupported_channel");
    }
    const body = new URLSearchParams({
      From: request.fromAddress,
      To: request.toAddress,
      Body: request.body,
      StatusCallback: getTwilioStatusCallbackUrl()
    });

    let response: Response;
    try {
      response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(this.accountReference)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${this.accountReference}:${this.authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body
        }
      );
    } catch (error) {
      throw new ProviderDispatchError(
        error instanceof Error ? error.message : "Twilio request did not complete",
        "ambiguous",
        "network_error"
      );
    }

    const payload = await response.json().catch(() => ({})) as TwilioMessageResponse;
    if (!response.ok) {
      const message = payload.message ?? `Twilio returned HTTP ${response.status}`;
      if (response.status === 429) throw new ProviderDispatchError(message, "retryable", String(payload.code ?? response.status));
      if (response.status >= 500) throw new ProviderDispatchError(message, "ambiguous", String(payload.code ?? response.status));
      throw new ProviderDispatchError(message, "permanent", String(payload.code ?? response.status));
    }
    if (!payload.sid) throw new ProviderDispatchError("Twilio response did not include a message SID", "ambiguous", "missing_sid");

    return {
      providerMessageId: payload.sid,
      status: payload.status === "sent" ? "sent" : "submitted"
    };
  }
}

export function getTwilioWebhookUrl(requestUrl: string) {
  const request = new URL(requestUrl);
  const configuredBase = process.env.TWILIO_WEBHOOK_BASE_URL;
  if (configuredBase) return new URL(`${request.pathname}${request.search}`, configuredBase).toString();
  if (process.env.NODE_ENV === "production") {
    throw new Error("TWILIO_WEBHOOK_BASE_URL is required in production");
  }
  return request.toString();
}

export function getTwilioStatusCallbackUrl() {
  const baseUrl = process.env.TWILIO_WEBHOOK_BASE_URL;
  if (!baseUrl) throw new Error("TWILIO_WEBHOOK_BASE_URL is required to send SMS");
  return new URL("/api/webhooks/communications/twilio/status", baseUrl).toString();
}
