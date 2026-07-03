import { NextResponse } from "next/server";

import { queueHumanSmsReply } from "@/lib/communications/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { conversationId } = await context.params;
  const payload = await request.json().catch(() => null) as { body?: unknown } | null;
  if (typeof payload?.body !== "string" || !payload.body.trim()) {
    return NextResponse.json({ error: "Message body is required" }, { status: 400 });
  }

  try {
    const message = await queueHumanSmsReply(conversationId, payload.body);
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to queue reply";
    if (/access|required|authentication|entitlement|outbound is disabled|test allowlist|A2P approval|not enabled for test outbound/i.test(message)) {
      return NextResponse.json({ error: "You do not have access to send from this conversation." }, { status: 403 });
    }
    if (/body|limit|consent|opted/i.test(message)) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error("Unable to queue communication reply", error);
    return NextResponse.json({ error: "Unable to queue reply" }, { status: 500 });
  }
}
