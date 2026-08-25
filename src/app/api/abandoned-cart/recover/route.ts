import { NextResponse } from "next/server";

// No client calls this endpoint: Stripe webhook fulfillment updates carts
// server-side. Keeping an unauthenticated email-to-DB mutation would let
// anyone suppress another person's recovery emails.
export async function POST() {
  return NextResponse.json(
    { success: false, error: "This endpoint is no longer available." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
