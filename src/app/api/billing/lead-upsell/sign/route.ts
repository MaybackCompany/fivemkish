import { NextResponse } from "next/server";

// POST /api/billing/lead-upsell/sign
// The legacy targets are not in the approved public product catalog. Keep the
// endpoint explicit and fail closed so stale clients cannot mint discount
// tokens for retired products.
export async function POST() {
  return NextResponse.json(
    { error: "This offer is no longer available", detail: "lead_upsell_retired" },
    { status: 410 },
  );
}
