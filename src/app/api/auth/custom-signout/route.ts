import { NextRequest, NextResponse } from "next/server";
import { clearDatabaseSession } from "@/lib/auth-session";
import { recordAuthEvent } from "@/lib/auth-events";

export async function POST(request: NextRequest) {
  await recordAuthEvent({ type: "signout.requested", request });
  await clearDatabaseSession();
  return NextResponse.json({ ok: true });
}

export async function GET(request: NextRequest) {
  await recordAuthEvent({
    type: "signout.rejected",
    request,
    metadata: { reason: "method_not_allowed" },
  });
  return NextResponse.json(
    { error: "Use POST to sign out." },
    { status: 405, headers: { Allow: "POST" } },
  );
}
