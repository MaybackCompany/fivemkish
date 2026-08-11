import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/me/purchases — returns the caller's purchase history with any
// linked service ticket so the UI can render the "My purchases" section on
// their profile.

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const purchases = await db.purchase.findMany({
    where: { userId: session.user.id },
    include: {
      product: {
        select: {
          slug: true,
          title: true,
          pathTag: true,
          membershipRequired: true,
          deliveryChannel: true,
          type: true,
          price: true,
          coverImage: true,
        },
      },
      ticket: {
        select: {
          id: true,
          status: true,
          clientMessage: true,
          discordThread: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ purchases });
}

