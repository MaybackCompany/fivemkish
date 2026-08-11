import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

// Customer-editable FiveM server profile. One row per user (CustomerProfile),
// created on first save. Scoped strictly to the signed-in user.

const STAGES = ["", "idea", "mid_build", "live", "scaling", "relaunch", "rescue"];
const TYPES = ["", "serious_rp", "economy", "custom_framework", "casual_rp", "other"];

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function url(v: unknown): string {
  const s = str(v, 300);
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const profile = await db.customerProfile.findUnique({ where: { userId: session.user.id } });
  return NextResponse.json({ profile: profile ?? null });
}

export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const stage = str(body.serverStage, 20);
  const type = str(body.serverType, 30);

  const data = {
    bio: str(body.bio, 600),
    serverName: str(body.serverName, 120),
    serverStage: STAGES.includes(stage) ? stage : "",
    serverType: TYPES.includes(type) ? type : "",
    discordUrl: url(body.discordUrl),
    websiteUrl: url(body.websiteUrl),
    storeUrl: url(body.storeUrl),
    goals: str(body.goals, 1000),
    blockers: str(body.blockers, 1000),
  };

  const profile = await db.customerProfile.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, ...data },
    update: data,
  });
  await logActivity({ userId: session.user.id, actorUserId: session.user.id, type: "profile_update", title: "Updated server profile" });
  return NextResponse.json({ profile });
}

