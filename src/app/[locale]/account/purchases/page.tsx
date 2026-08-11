export const dynamic = "force-dynamic";

import { viewerGateOrSignIn } from "@/components/access/gate";
import PurchasesClient from "./PurchasesClient";
import { localePathPrefix } from "@/i18n/config";

// Server-side session validation before the client shell renders (see the sibling
// account/page.tsx note): the proxy only checks cookie presence, so an expired
// cookie otherwise reaches the client and loops on "unable to load".
export default async function PurchasesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await viewerGateOrSignIn(locale, `${localePathPrefix(locale)}/account/purchases`);
  return <PurchasesClient />;
}

