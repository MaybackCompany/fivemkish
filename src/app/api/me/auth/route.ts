import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      emailVerified: true,
      emailVerifiedAt: true,
      discordId: true,
      discordRolesClaimed: true,
      accounts: {
        orderBy: { createdAt: "desc" },
        select: { provider: true, createdAt: true },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  return NextResponse.json({
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt ?? user.emailVerified,
    discordId: user.discordId,
    discordRolesClaimed: user.discordRolesClaimed,
    accounts: user.accounts,
  });
}

