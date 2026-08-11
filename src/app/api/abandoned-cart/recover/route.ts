import { NextResponse } from "next/server";
import { db } from "@/lib/db";

interface RecoverBody {
  email?: string;
}

export async function POST(request: Request) {
  try {
    // Origin check — only allow requests from our own site
    const origin = request.headers.get("origin");
    const allowed =
      process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";
    if (!origin || !origin.startsWith(allowed)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const body = (await request.json()) as RecoverBody;

    const { email } = body;

    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Valid email is required" },
        { status: 400 },
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    await db.abandonedCart.updateMany({
      where: {
        email: normalizedEmail,
        recoveredAt: null,
      },
      data: {
        recoveredAt: new Date(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[abandoned-cart/recover] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

