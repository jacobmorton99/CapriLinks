import "server-only";

import type { EmailEnvelope, EmailSendResult } from "./types";

// EmailProvider is the contract every delivery adapter must satisfy.
// No provider-specific logic belongs outside of the concrete adapter file.
export interface EmailProvider {
  readonly name: string;
  send(envelope: EmailEnvelope): Promise<EmailSendResult>;
  isConfigured(): boolean;
}
