import { NextResponse } from "next/server";

export async function POST(request: Request) {
  void request;
  return NextResponse.json({ error: "wheel_claim_retired" }, { status: 410 });
}
