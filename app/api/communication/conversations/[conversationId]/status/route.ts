import { NextResponse } from "next/server";

import { communicationOperationError, UUID_PATTERN } from "@/lib/communications/http";
import { transitionConversationStatus, type ConversationStatus } from "@/lib/communications/operations";

const STATUSES = new Set<ConversationStatus>(["needs_reply", "handled", "follow_up", "booked", "closed"]);

export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });

  const payload = await request.json().catch(() => null) as { status?: unknown } | null;
  if (typeof payload?.status !== "string" || !STATUSES.has(payload.status as ConversationStatus)) {
    return NextResponse.json({ error: "A supported conversation status is required." }, { status: 400 });
  }

  try {
    await transitionConversationStatus(conversationId, payload.status as ConversationStatus);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return communicationOperationError(error);
  }
}
