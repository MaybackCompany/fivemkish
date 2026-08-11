import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { localePathPrefix } from "@/i18n/config";

export const metadata: Metadata = {
  title: "Classroom preview | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function RetiredClassroomPreviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`${localePathPrefix(locale)}/classroom`);
}

