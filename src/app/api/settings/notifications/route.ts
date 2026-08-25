import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/settings/notifications — return user's email and whether they have one set
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, displayName: true, emailOptOut: true, marketingConsent: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      email: user.email,
      emailNotificationsEnabled: !!user.email,
      emailOptOut: user.emailOptOut,
      marketingConsent: user.marketingConsent,
      displayName: user.displayName,
    });
  } catch (error) {
    console.error("Failed to fetch notification settings:", error);
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 },
    );
  }
}

// PUT /api/settings/notifications — update user email for notifications
export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { email, emailOptOut, marketingConsent } = body;

    // Validate email format if provided
    if (email !== null && email !== undefined && email !== "") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (typeof email !== "string" || !emailRegex.test(email)) {
        return NextResponse.json(
          { error: "Invalid email format" },
          { status: 400 },
        );
      }
    }
    if (marketingConsent !== undefined && typeof marketingConsent !== "boolean") {
      return NextResponse.json(
        { error: "marketingConsent must be a boolean" },
        { status: 400 },
      );
    }

    // Build update data
    const updateData: { email?: string | null; emailOptOut?: boolean; marketingConsent?: boolean } = {};
    if (email !== undefined) {
      updateData.email = email || null;
    }
    if (typeof emailOptOut === "boolean") {
      updateData.emailOptOut = emailOptOut;
    }
    if (typeof marketingConsent === "boolean") {
      updateData.marketingConsent = marketingConsent;
    }

    const updatedUser = await db.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: { email: true, emailOptOut: true, marketingConsent: true },
    });

    return NextResponse.json({
      success: true,
      email: updatedUser.email,
      emailNotificationsEnabled: !!updatedUser.email,
      emailOptOut: updatedUser.emailOptOut,
      marketingConsent: updatedUser.marketingConsent,
    });
  } catch (error) {
    console.error("Failed to update notification settings:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 },
    );
  }
}
