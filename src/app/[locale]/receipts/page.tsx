import { redirect } from "next/navigation";
import { localePathPrefix } from "@/i18n/config";

// Receipts live in the billing hub's History tab.
export default async function ReceiptsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`${localePathPrefix(locale)}/billing#history`);
}

