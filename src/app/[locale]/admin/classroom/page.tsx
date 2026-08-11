import { redirect } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

// PRD §6 names /admin/classroom as the entry, but /admin/** is wrapped in the
// command-os AdminShell (src/app/[locale]/admin/layout.tsx). The classroom CMS
// must use the MEMBER Navbar, so the real UI lives at /classroom/manage; this
// thin page just forwards there (the admin layout's requireAdmin gate still runs
// first, keeping the entry admin-only).
export default async function AdminClassroomRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`${localePathPrefix(locale)}/classroom/manage`);
}

