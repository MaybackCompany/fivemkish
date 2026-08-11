import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";

const bodySchema = z.object({
  payoutEmail: z.string().trim().email().max(254),
});

// PUT /api/affiliates/payout-email — set the affiliate's payout destination.
// Single source of truth for payout details (User.payoutEmail).
export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  const updated = await db.user.update({
    where: { id: session.user.id },
    data: { payoutEmail: parsed.data.payoutEmail },
    select: { payoutEmail: true },
  });

  return NextResponse.json({ payoutEmail: updated.payoutEmail });
}

