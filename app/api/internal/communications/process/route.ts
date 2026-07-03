import { NextResponse } from "next/server";

import { isCommunicationWorkerAuthorized } from "@/lib/communications/internal-auth";
import { getHostedSmsReadiness } from "@/lib/communications/readiness";
import { processCommunicationOutbox } from "@/lib/communications/service";

export async function GET(request: Request) {
  if (!isCommunicationWorkerAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const readiness = await getHostedSmsReadiness();
  return NextResponse.json(readiness, { status: readiness.ready ? 200 : 503 });
}

export async function POST(request: Request) {
  if (!isCommunicationWorkerAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const results = await processCommunicationOutbox();
  return NextResponse.json({ processed: results.length, results });
}
