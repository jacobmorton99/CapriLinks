import { NextResponse } from "next/server";

import { TelnyxSmsProvider } from "@/lib/communications/providers/telnyx";
import { normalizeTelnyxDeliveryReceipt, parseTelnyxWebhookBody } from "@/lib/communications/providers/telnyx-webhooks";
import { applyDeliveryReceipt } from "@/lib/communications/service";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const timestamp = request.headers.get("telnyx-timestamp") ?? "";
  const signature = request.headers.get("telnyx-signature-ed25519") ?? "";
  const provider = TelnyxSmsProvider.fromEnvironment();
  if (!provider.verifyWebhook(rawBody, timestamp, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 403 });
  }

  let envelope;
  try {
    envelope = parseTelnyxWebhookBody(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }

  const receipt = normalizeTelnyxDeliveryReceipt(envelope, rawBody);
  if (receipt) await applyDeliveryReceipt(receipt);
  return new NextResponse(null, { status: 204 });
}
