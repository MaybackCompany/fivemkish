import { NextResponse } from "next/server";

// This legacy endpoint used reusable static Stripe promotion codes. Keep the
// route for old clients, but fail closed until a durable, single-use offer
// ledger exists. A process-local rate limit cannot protect a money discount.
export async function POST() {
  return NextResponse.json(
    { error: "This offer is no longer available." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
