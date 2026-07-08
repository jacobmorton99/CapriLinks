export function buildTelnyxSendRequestBody({ messagingProfileId, fromAddress, toAddress, body, webhookUrl }) {
  return {
    messaging_profile_id: messagingProfileId,
    from: fromAddress,
    to: toAddress,
    text: body,
    webhook_url: webhookUrl
  };
}

export function classifyTelnyxSendResponse(httpStatus, payload) {
  const data = payload && typeof payload === "object" ? payload : {};

  if (httpStatus >= 200 && httpStatus < 300) {
    const messageId = data.data?.id;
    if (!messageId) {
      return { outcome: "error", category: "ambiguous", code: "missing_id", message: "Telnyx response did not include a message id" };
    }
    const outboundStatus = data.data?.to?.[0]?.status;
    return { outcome: "sent", providerMessageId: messageId, status: outboundStatus === "sent" ? "sent" : "submitted" };
  }

  const firstError = Array.isArray(data.errors) ? data.errors[0] : undefined;
  const message = firstError?.detail ?? firstError?.title ?? `Telnyx returned HTTP ${httpStatus}`;
  const code = firstError?.code ?? String(httpStatus);
  if (httpStatus === 429) return { outcome: "error", category: "retryable", code, message };
  if (httpStatus >= 500) return { outcome: "error", category: "ambiguous", code, message };
  return { outcome: "error", category: "permanent", code, message };
}
