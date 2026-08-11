import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/roles — list all Discord role mappings
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const mappings = await db.discordRoleMapping.findMany({
    orderBy: { permissionLevel: "asc" },
  });

  return NextResponse.json(mappings);
}

// POST /api/admin/roles — create or update a role mapping
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const { discordRoleId, roleName, permissionLevel } = body;

  if (!discordRoleId || !roleName || permissionLevel === undefined) {
    return NextResponse.json(
      { error: "discordRoleId, roleName, and permissionLevel are required" },
      { status: 400 }
    );
  }

  if (permissionLevel < 1 || permissionLevel > 5) {
    return NextResponse.json(
      { error: "permissionLevel must be between 1 and 5" },
      { status: 400 }
    );
  }

  const mapping = await db.discordRoleMapping.upsert({
    where: { discordRoleId },
    update: { roleName, permissionLevel },
    create: { discordRoleId, roleName, permissionLevel },
  });

  return NextResponse.json(mapping);
}

// DELETE /api/admin/roles — delete a role mapping
export async function DELETE(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  try {
    await db.discordRoleMapping.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "P2025") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

