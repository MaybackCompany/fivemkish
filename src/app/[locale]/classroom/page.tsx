export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { ClassroomForgeShell } from "@/components/classroom-forge/ClassroomForgeShell";
import { CourseLibrary } from "@/components/classroom-forge/CourseLibrary";
import { ClassroomManageClient } from "@/components/classroom-forge/admin/ClassroomManageClient";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import { getSession } from "@/lib/permissions";
import { localePathPrefix } from "@/i18n/config";

// The classroom catalog sits behind the member auth-wall (see src/proxy.ts);
// individual published course pages carry their own indexable metadata, but
// the gated catalog itself stays out of the index.
export const metadata: Metadata = {
  title: "Videos | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

// The Classroom is the `videos` module. Logged-out users are bounced to sign-in
// (catalog is member content); the catalog renders the full published video
// grid and draws per-card locked states (Lock overlay + unlock CTA) from the
// per-user `locked` flag in GET /api/courses.
export default async function ClassroomPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    const callbackPath = `${localePathPrefix(locale)}/classroom`;
    redirect(
      `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(callbackPath)}`,
    );
  }

  // Kishi gets the authoring dashboard at the canonical classroom route. The
  // separate /manage route remains only as a backwards-compatible entry point.
  if (await isClassroomAdmin(session)) return <ClassroomManageClient />;

  return (
    <ClassroomForgeShell>
      {/* Capped, centred content column — without this the catalog stretches the
          full viewport, so on wide screens the 3-up grid balloons each card to
          ~560px ("zoomed in"). max-w-6xl matches the /classroom/preview page. */}
      <div className="mx-auto max-w-6xl px-6 pb-24 pt-8 sm:px-8">
        <header className="mb-7">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Courses</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse the library and pick up where you left off.
          </p>
        </header>
        <CourseLibrary showResume />
      </div>
    </ClassroomForgeShell>
  );
}
