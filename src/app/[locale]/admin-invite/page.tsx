export const dynamic = "force-dynamic";

import { Suspense } from "react";
import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import AdminInviteClient from "./AdminInviteClient";

export function generateMetadata(): Metadata {
  return { title: "Accept admin invite", robots: NOINDEX_ROBOTS };
}

// /admin-invite — deliberately NOT under /admin so a not-yet-admin invitee can
// reach it. All access control lives in POST /api/admin/invite-accept, which
// requires the signed-in session email to match the invited email.
export default async function AdminInvitePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <Suspense fallback={null}>
      <AdminInviteClient locale={locale} />
    </Suspense>
  );
}

