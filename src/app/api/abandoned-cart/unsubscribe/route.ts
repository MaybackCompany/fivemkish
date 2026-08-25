import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token) {
    return new NextResponse("Invalid unsubscribe link.", { status: 400 });
  }

  const cart = await db.abandonedCart.findUnique({
    where: { unsubscribeToken: token },
    select: { email: true },
  });
  if (!cart) {
    return new NextResponse("Invalid unsubscribe link.", { status: 404 });
  }

  await db.abandonedCart.updateMany({
    where: { email: cart.email, recoveredAt: null },
    data: { marketingConsent: false, recoveryClaimedAt: null },
  });
  return new NextResponse("You are unsubscribed from checkout reminders.", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
