import { NextResponse } from "next/server";

import { communicationOperationError, UUID_PATTERN } from "@/lib/communications/http";
import { assignConversation } from "@/lib/communications/operations";

export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });

  const payload = await request.json().catch(() => null) as { userId?: unknown; reason?: unknown } | null;
  if (typeof payload?.userId !== "string" || !UUID_PATTERN.test(payload.userId)) {
    return NextResponse.json({ error: "A valid assignee is required." }, { status: 400 });
  }
  if (payload.reason !== undefined && (typeof payload.reason !== "string" || payload.reason.length > 500)) {
    return NextResponse.json({ error: "Assignment reason is invalid." }, { status: 400 });
  }

  try {
    await assignConversation(conversationId, payload.userId, typeof payload.reason === "string" ? payload.reason : undefined);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return communicationOperationError(error);
  }
}
