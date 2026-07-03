import { NextResponse } from "next/server";

import { getTwilioWebhookUrl, TwilioSmsProvider } from "@/lib/communications/providers/twilio";
import { formDataToTwilioFields, normalizeTwilioInboundSms } from "@/lib/communications/providers/twilio-webhooks";
import { ingestInboundMessage } from "@/lib/communications/service";

export async function POST(request: Request) {
  const fields = formDataToTwilioFields(await request.formData());
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const provider = TwilioSmsProvider.fromEnvironment();
  if (!provider.verifyWebhook(getTwilioWebhookUrl(request.url), fields, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }

  await ingestInboundMessage(normalizeTwilioInboundSms(fields));
  return new NextResponse("<Response></Response>", {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" }
  });
}
