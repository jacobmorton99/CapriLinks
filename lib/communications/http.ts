import "server-only";

import { NextResponse } from "next/server";

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function communicationOperationError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/not found/i.test(message)) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (/authentication/i.test(message)) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (/access|required|capability|entitlement|active member/i.test(message)) {
    return NextResponse.json({ error: "You do not have access to perform this operation." }, { status: 403 });
  }
  console.error("Communication operation failed", error);
  return NextResponse.json({ error: "Unable to update the conversation." }, { status: 500 });
}
