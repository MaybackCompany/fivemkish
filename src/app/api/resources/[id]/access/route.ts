import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { canAccessResource } from "@/lib/resource-access";

/**
 * GET /api/resources/[id]/access
 * Entitlement gate for a resource. On success: record the open + redirect to the
 * resource target (external URL today; presigned file URL once storage lands).
 * On failure: 403 (unauthenticated/forbidden) so the client can prompt upgrade.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const resource = await db.resource.findUnique({
    where: { id },
    select: { id: true, permissionLevel: true, productId: true, published: true, kind: true, externalUrl: true },
  });
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const session = await getSession();
  const allowed = await canAccessResource(session, resource);
  if (!allowed) {
    return NextResponse.json({ error: "This resource is locked for your plan." }, { status: 403 });
  }

  // Files arrive in a later phase (presigned URL). For now only link/template targets.
  if (!resource.externalUrl) {
    return NextResponse.json({ error: "This resource is not downloadable yet." }, { status: 409 });
  }

  // Best-effort open counter; never block the redirect on it.
  try {
    await db.resource.update({ where: { id }, data: { downloadCount: { increment: 1 } } });
  } catch {
    // ignore counter failures
  }

  return NextResponse.redirect(resource.externalUrl, { status: 302 });
}

