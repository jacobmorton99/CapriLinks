import "server-only";

import type { EmailProvider } from "../provider";
import type { EmailAddress, EmailEnvelope, EmailFailureClassification, EmailSendResult } from "../types";

type ResendSendResponse = {
  id?: string;
  message?: string;
  name?: string;
};

function formatAddress(address: EmailAddress): string {
  return address.name ? `${address.name} <${address.email}>` : address.email;
}

function classifyFailure(status: number): EmailFailureClassification {
  if (status === 429) return "rate_limited";
  if (status === 401 || status === 403) return "configuration_error";
  if (status === 400 || status === 422) return "invalid_recipient";
  if (status >= 500) return "provider_error";
  return "unknown";
}

// ResendEmailProvider: sends through Resend's REST API directly (no SDK
// dependency), matching the same fetch-based style already used by
// TwilioSmsProvider (lib/communications/providers/twilio.ts).
export class ResendEmailProvider implements EmailProvider {
  readonly name = "resend";

  private constructor(private readonly apiKey: string) {}

  // Returns null when RESEND_API_KEY is absent. The email registry
  // (lib/email/registry.ts) falls back to StubEmailProvider in that case —
  // this is the fail-closed behavior: no key means no real email is ever
  // sent, silently and safely.
  static fromEnvironment(): ResendEmailProvider | null {
    const key = process.env.RESEND_API_KEY;
    if (!key) return null;
    return new ResendEmailProvider(key);
  }

  isConfigured(): boolean {
    return true;
  }

  async send(envelope: EmailEnvelope): Promise<EmailSendResult> {
    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: formatAddress(envelope.from),
          to: [formatAddress(envelope.to)],
          reply_to: envelope.replyTo ? formatAddress(envelope.replyTo) : undefined,
          subject: envelope.subject,
          text: envelope.textBody,
          html: envelope.htmlBody
        })
      });
    } catch (error) {
      return {
        success: false,
        errorMessage: error instanceof Error ? error.message : "Resend request did not complete",
        failureClassification: "provider_error"
      };
    }

    const payload = await response.json().catch(() => ({})) as ResendSendResponse;

    if (!response.ok) {
      return {
        success: false,
        errorMessage: payload.message ?? `Resend returned HTTP ${response.status}`,
        errorCode: String(response.status),
        failureClassification: classifyFailure(response.status),
        responseMetadata: { status: response.status, name: payload.name }
      };
    }

    if (!payload.id) {
      return {
        success: false,
        errorMessage: "Resend response did not include a message id",
        failureClassification: "unknown",
        responseMetadata: { status: response.status }
      };
    }

    return {
      success: true,
      providerMessageId: payload.id,
      responseMetadata: { status: response.status }
    };
  }
}
