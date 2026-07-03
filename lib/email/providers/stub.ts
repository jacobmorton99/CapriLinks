import "server-only";

import type { EmailProvider } from "../provider";
import type { EmailEnvelope, EmailSendResult } from "../types";

// StubEmailProvider: records sends in memory, never contacts a real SMTP/API endpoint.
// Used when no real provider is configured. Safe for development and testing.
export class StubEmailProvider implements EmailProvider {
  readonly name = "stub";

  private readonly _sent: Array<{ envelope: EmailEnvelope; timestamp: string }> = [];

  async send(envelope: EmailEnvelope): Promise<EmailSendResult> {
    const providerMessageId = `stub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    this._sent.push({ envelope, timestamp: new Date().toISOString() });
    return {
      success: true,
      providerMessageId,
      responseMetadata: {
        stub: true,
        to: envelope.to.email,
        subject: envelope.subject
      }
    };
  }

  isConfigured(): boolean {
    return true;
  }

  getSent(): ReadonlyArray<{ envelope: EmailEnvelope; timestamp: string }> {
    return this._sent;
  }

  clear(): void {
    this._sent.length = 0;
  }
}
