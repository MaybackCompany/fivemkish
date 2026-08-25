import { NextResponse } from "next/server";

// GET /api/me/lifetime-cta
// Historical lifetime entitlements remain readable elsewhere, but the clean
// launch does not sell new lifetime Membership/VIP access.

export async function GET() {
  return NextResponse.json({
    show: false,
    detail: "public_billing_cadence_retired",
  });
}
