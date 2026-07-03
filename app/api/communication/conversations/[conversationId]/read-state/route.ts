import { NextResponse } from "next/server";

import { communicationOperationError, UUID_PATTERN } from "@/lib/communications/http";
import { setConversationReadState } from "@/lib/communications/operations";

export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await context.params;
  if (!UUID_PATTERN.test(conversationId)) return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });

  const payload = await request.json().catch(() => null) as { isRead?: unknown } | null;
  if (typeof payload?.isRead !== "boolean") return NextResponse.json({ error: "Read state is required." }, { status: 400 });

  try {
    await setConversationReadState(conversationId, payload.isRead);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return communicationOperationError(error);
  }
}
