import "server-only";

import { getEmailProvider } from "./registry";
import { renderEmailFromTemplate } from "./templates";
import { isSuppressed, markEmailFailed, markEmailSent } from "./outbox";
import type { EmailOutboxItem, EmailSendResult, EmailWorkerOutcome } from "./types";

// EMAIL_FROM_ADDRESS must be a domain verified in Resend (see .env.example).
// Falls back to the existing default when unset, so unconfigured behavior is
// unchanged from before Resend was wired in.
const FROM_ADDRESS = {
  email: process.env.EMAIL_FROM_ADDRESS || "noreply@caprilinks.com",
  name:  process.env.EMAIL_FROM_NAME    || "CapriLinks"
};

export async function dispatchOutboxItem(item: EmailOutboxItem): Promise<EmailWorkerOutcome> {
  // Check suppression list before attempting delivery
  const suppressed = await isSuppressed(item.recipient_email);
  if (suppressed) {
    // Suppress silently — we do not retry suppressed addresses
    const suppressResult: EmailSendResult = {
      success: false,
      errorMessage: "Recipient is suppressed",
      failureClassification: "blacklisted"
    };
    await markEmailFailed(item.id, item.lease_token!, "suppression-check", suppressResult);
    return { outboxId: item.id, status: "suppressed", error: "Recipient suppressed" };
  }

  // Render the template with the stored variables
  let subject: string, textBody: string, htmlBody: string;
  try {
    ({ subject, textBody, htmlBody } = await renderEmailFromTemplate(
      item.template_key,
      item.template_variables as Record<string, string>
    ));
  } catch (err) {
    const renderResult: EmailSendResult = {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Template render failure",
      failureClassification: "template_error"
    };
    await markEmailFailed(item.id, item.lease_token!, "template-renderer", renderResult);
    return { outboxId: item.id, status: "dead_lettered", error: renderResult.errorMessage };
  }

  const provider = getEmailProvider();
  if (provider.name === "stub") {
    console.warn(
      "[email] Sending via stub provider — RESEND_API_KEY is not configured, no real email will be sent",
      { emailType: item.email_type, outboxId: item.id }
    );
  }

  let sendResult: EmailSendResult;
  try {
    sendResult = await provider.send({
      to:      { email: item.recipient_email, name: item.recipient_name ?? undefined },
      from:    FROM_ADDRESS,
      replyTo: item.reply_to ? { email: item.reply_to } : undefined,
      subject,
      textBody,
      htmlBody,
      metadata: {
        outbox_id:    item.id,
        email_type:   item.email_type,
        template_key: item.template_key
      }
    });
  } catch (err) {
    sendResult = {
      success: false,
      errorMessage: err instanceof Error ? err.message : "Unexpected provider error",
      failureClassification: "provider_error"
    };
  }

  if (sendResult.success) {
    await markEmailSent(item.id, item.lease_token!, provider.name, sendResult);
    return { outboxId: item.id, status: "sent", providerMessageId: sendResult.providerMessageId };
  }

  await markEmailFailed(item.id, item.lease_token!, provider.name, sendResult);

  // Distinguish dead_letter from retry_scheduled based on classification
  const nonRetryable = [
    "invalid_recipient", "blacklisted", "template_error", "configuration_error"
  ];
  const willDeadLetter =
    nonRetryable.includes(sendResult.failureClassification ?? "") ||
    item.attempt_count + 1 >= item.max_attempts;

  return {
    outboxId: item.id,
    status:   willDeadLetter ? "dead_lettered" : "retry_scheduled",
    error:    sendResult.errorMessage
  };
}
