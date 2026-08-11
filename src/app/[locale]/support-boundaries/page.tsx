import { permanentRedirect } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

export default async function SupportBoundariesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  permanentRedirect(`${localePathPrefix(locale) || "/"}`);
}

