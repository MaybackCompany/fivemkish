export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { getSession } from "@/lib/permissions";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import { ClassroomManageClient } from "@/components/classroom-forge/admin/ClassroomManageClient";

export const metadata: Metadata = {
  title: "Classroom manager | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

// Kishi-only classroom CMS. Rendered inside the member ClassroomForgeShell (the
// floating Navbar), NOT the /admin command-os AdminShell — see the sibling
// /admin/classroom redirect that keeps the PRD's named entry point. The gate is
// the same Discord-allowlist check every 5a admin route enforces; non-admins get
// a 404 so the surface is not even discoverable.
export default async function ClassroomManagePage() {
  const session = await getSession();
  if (!(await isClassroomAdmin(session))) notFound();

  return <ClassroomManageClient />;
}

