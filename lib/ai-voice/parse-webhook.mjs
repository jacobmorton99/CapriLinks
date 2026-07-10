// Extracts the fields needed to resolve tenant + call identity from a raw
// Vapi server-message webhook body. Tenant resolution keys off the
// *receiving E.164 number* (matching how SMS/missed-call already resolve
// communication_endpoints — see ingest_inbound_sms/ingest_missed_call),
// not a Vapi-specific phone-number ID, since the number itself is far more
// likely to be stable/correctly-pathed than an ID whose exact nesting this
// codebase could not fully confirm against Vapi's docs (see the 2026-07-10
// architecture review, section 4). phoneNumberId is captured too, best
// effort, for reference/debugging only — it is never the join key.
//
// TODO(verify-live): confirm the exact field paths against one real
// captured assistant-request payload before removing the multi-path
// fallbacks below. Do not narrow this to a single path from documentation
// alone.

function firstDefined(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}

export function extractVapiMessage(body) {
  return body && typeof body === "object" ? body.message ?? body : null;
}

export function extractAssistantRequestFields(body) {
  const message = extractVapiMessage(body);
  if (!message || typeof message !== "object") return null;

  const call = message.call ?? {};
  const phoneNumber = message.phoneNumber ?? call.phoneNumber ?? {};
  const customer = call.customer ?? {};

  const callId = firstDefined(call.id, message.callId);
  const toNumber = firstDefined(phoneNumber.number, phoneNumber.e164, call.to);
  const fromNumber = firstDefined(customer.number, call.from, message.customer?.number);
  const phoneNumberId = firstDefined(phoneNumber.id, call.phoneNumberId);

  if (!callId || !toNumber || !fromNumber) return null;
  return { callId, toNumber, fromNumber, phoneNumberId };
}

export function extractMessageType(body) {
  const message = extractVapiMessage(body);
  return message && typeof message.type === "string" ? message.type : null;
}
