import { NextResponse } from "next/server";

import { getTwilioWebhookUrl, TwilioSmsProvider } from "@/lib/communications/providers/twilio";
import { formDataToTwilioFields, normalizeTwilioDeliveryReceipt } from "@/lib/communications/providers/twilio-webhooks";
import { applyDeliveryReceipt } from "@/lib/communications/service";

export async function POST(request: Request) {
  const fields = formDataToTwilioFields(await request.formData());
  const signature = request.headers.get("x-twilio-signature") ?? "";
  const provider = TwilioSmsProvider.fromEnvironment();
  if (!provider.verifyWebhook(getTwilioWebhookUrl(request.url), fields, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }

  const receipt = normalizeTwilioDeliveryReceipt(fields);
  if (receipt) await applyDeliveryReceipt(receipt);
  return new NextResponse(null, { status: 204 });
}
