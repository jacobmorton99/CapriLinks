import { NextResponse } from "next/server";

import { getTwilioWebhookUrl, TwilioSmsProvider } from "@/lib/communications/providers/twilio";
import { formDataToTwilioFields } from "@/lib/communications/providers/twilio-webhooks";
import { MISSED_CALL_TWIML, normalizeTwilioMissedCall } from "@/lib/communications/providers/twilio-voice";
import { ingestMissedCall } from "@/lib/communications/service";

// Twilio's account auth token is shared across voice and SMS, so signature
// verification reuses TwilioSmsProvider here rather than duplicating it.
//
// MVP scope: this number only ever receives calls the business itself did not
// answer (routed here by the business's own no-answer/busy forwarding), so
// every hit is treated as a missed call. No <Dial>, no IVR, no recording —
// just a short policy-neutral greeting, then log + policy-gated follow-up.
export async function POST(request: Request) {
  const fields = formDataToTwilioFields(await request.formData());
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const provider = TwilioSmsProvider.fromEnvironment();
  if (!provider.verifyWebhook(getTwilioWebhookUrl(request.url), fields, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }

  await ingestMissedCall(normalizeTwilioMissedCall(fields));

  return new NextResponse(MISSED_CALL_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" }
  });
}
