import { redirect } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`${localePathPrefix(locale)}/sign-in`);
}

