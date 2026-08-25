import { NextResponse, type NextRequest } from "next/server";
import { handleEnterprisePost } from "@/lib/enterprise/http";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { canCheckoutEnterpriseApplication } from "@/lib/enterprise/qualification";

export async function POST(req: NextRequest) {
  return handleEnterprisePost(req, "legacy");
}

export async function PUT(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const input = body && typeof body === "object"
    ? body as Record<string, unknown>
    : {};
  const intakeId = typeof input.intakeId === "string" ? input.intakeId.trim() : "";
  const session = await getSession();
  const suppliedEmail = typeof input.email === "string" ? input.email.trim() : "";
  const buyerEmail = session?.user?.email?.trim() || suppliedEmail;
  if (!intakeId || !buyerEmail) {
    return NextResponse.json(
      { error: "This Enterprise application is not approved for payment.", detail: "enterprise_application_not_approved" },
      { status: 403 },
    );
  }

  const application = await db.enterpriseApplication.findUnique({
    where: { id: intakeId },
    select: {
      applicationKind: true,
      email: true,
      qualificationStatus: true,
      status: true,
    },
  });
  if (!canCheckoutEnterpriseApplication(application, buyerEmail)) {
    return NextResponse.json(
      { error: "This Enterprise application is not approved for payment.", detail: "enterprise_application_not_approved" },
      { status: 403 },
    );
  }

  return NextResponse.json({ approved: true, intakeId });
}
