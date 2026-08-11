export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

export default async function LegacyCoursesRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`${localePathPrefix(locale)}/classroom/manage`);
}

