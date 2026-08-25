import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { normalizePath } from "@/lib/user-path";
import {
  isAudiencePath,
  learningPathForAudience,
  normalizeAudiencePath,
} from "@/lib/audience-path";

const ACCEPTED_INPUTS = ["server_owner", "developer", "tebex_seller", "existing_server", "entrepreneur"] as const;

// GET /api/user/path — return user's selected path
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true, selectedAudiencePath: true },
    });

    // Legacy "entrepreneur" rows get silently normalized to "developer".
    const stored = user?.selectedPath;
    return NextResponse.json({
      selectedPath: stored ? normalizePath(stored) : null,
      audiencePath: user?.selectedAudiencePath
        ? normalizeAudiencePath(user.selectedAudiencePath)
        : stored
          ? normalizeAudiencePath(stored)
          : null,
    });
  } catch (error) {
    console.error("Failed to fetch selected path:", error);
    return NextResponse.json(
      { error: "Failed to fetch selected path" },
      { status: 500 },
    );
  }
}

// PUT /api/user/path — update user's selected path
export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { path } = body;

    if (typeof path !== "string" || !ACCEPTED_INPUTS.includes(path as never)) {
      return NextResponse.json(
        {
          error:
            'Invalid path. Accepted values: "server_owner", "developer", "tebex_seller", or "existing_server".',
        },
        { status: 400 },
      );
    }

    const audiencePath = normalizeAudiencePath(path);
    const canonical = isAudiencePath(audiencePath)
      ? learningPathForAudience(audiencePath)
      : normalizePath(path);

    // Upsert handles dev-admin user who may not exist in DB
    const updatedUser = await db.user.upsert({
      where: { id: session.user.id },
      update: { selectedPath: canonical, selectedAudiencePath: audiencePath },
      create: {
        id: session.user.id,
        discordId: session.user.id,
        username: session.user.name ?? "user",
        displayName: session.user.name ?? "User",
        selectedPath: canonical,
        selectedAudiencePath: audiencePath,
      },
      select: { selectedPath: true, selectedAudiencePath: true },
    });

    return NextResponse.json({
      selectedPath: updatedUser.selectedPath,
      audiencePath: updatedUser.selectedAudiencePath,
    });
  } catch (error) {
    console.error("Failed to update selected path:", error);
    return NextResponse.json(
      { error: "Failed to update selected path" },
      { status: 500 },
    );
  }
}
