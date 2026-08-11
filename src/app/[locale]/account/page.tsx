export const dynamic = "force-dynamic";

import { viewerGateOrSignIn } from "@/components/access/gate";
import AccountClient from "./AccountClient";
import { localePathPrefix } from "@/i18n/config";

// Server-side session validation before the client shell renders. The proxy only
// checks for cookie PRESENCE, so an expired-but-present session cookie used to
// reach the client and loop forever on "unable to load". viewerGateOrSignIn
// validates the real session and redirects to sign-in when it is gone.
export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  await viewerGateOrSignIn(locale, `${localePathPrefix(locale)}/account`);
  return <AccountClient />;
}

