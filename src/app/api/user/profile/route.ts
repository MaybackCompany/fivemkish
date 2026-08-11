import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { isUserPath, normalizePath } from "@/lib/user-path";

const ACCEPTED_INPUTS = ["server_owner", "developer", "entrepreneur"] as const;

// GET /api/user/profile — return current user profile
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      displayName: true,
      avatar: true,
      selectedPath: true,
      email: true,
      discordId: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ profile: user });
}

// PATCH /api/user/profile — update displayName and selectedPath
export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const updates: Record<string, string> = {};

  // Validate displayName
  if ("displayName" in body) {
    const name = typeof body.displayName === "string" ? body.displayName.trim() : "";
    if (name.length === 0 || name.length > 64) {
      return NextResponse.json(
        { error: "displayName must be 1-64 characters" },
        { status: 400 },
      );
    }
    updates.displayName = name;
  }

  // Validate selectedPath. Accept legacy "entrepreneur"; normalize to "developer".
  if ("selectedPath" in body) {
    const path = body.selectedPath;
    if (typeof path !== "string" || !ACCEPTED_INPUTS.includes(path as (typeof ACCEPTED_INPUTS)[number])) {
      return NextResponse.json(
        { error: "selectedPath must be 'server_owner' or 'developer'" },
        { status: 400 },
      );
    }
    const normalized = normalizePath(path);
    if (!isUserPath(normalized)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }
    updates.selectedPath = normalized;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields to update" },
      { status: 400 },
    );
  }

  const updated = await db.user.update({
    where: { id: session.user.id },
    data: updates,
    select: {
      id: true,
      displayName: true,
      avatar: true,
      selectedPath: true,
      email: true,
      discordId: true,
    },
  });

  return NextResponse.json({ profile: updated });
}

