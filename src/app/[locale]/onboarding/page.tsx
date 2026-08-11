export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import { memberGateWithSync, ACCESS_LEVEL } from "@/lib/access-control";
import { db } from "@/lib/db";
import OnboardingClient from "./OnboardingClient";
import { localePathPrefix } from "@/i18n/config";

// Onboarding is a POST-PURCHASE flow. Logging in alone must never land a user
// here: logged-out visitors are sent to sign-in, and logged-in non-members are
// bounced to the store (where they can buy in) rather than the dashboard, which
// would itself bounce them onward. Only paying members reach the wizard.
export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();

  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/sign-in?callbackUrl=${localePathPrefix(locale)}/onboarding`);
  }

  // Same self-healing gate as the dashboard so an existing Discord member is not
  // bounced to /store before their roles are pulled in.
  const gate = await memberGateWithSync(session);
  if (!gate.isMember) {
    redirect(`${localePathPrefix(locale)}/services`);
  }

  // Onboarding runs once. A member who already finished the wizard cannot
  // re-open it by typing the URL — they are sent straight to the dashboard.
  const onboarded = await db.user.findUnique({
    where: { id: session.user.id },
    select: { onboardingCompletedAt: true },
  });
  if (onboarded?.onboardingCompletedAt) {
    redirect(`${localePathPrefix(locale)}/dashboard`);
  }

  // Only Enterprise members are offered the "book a strategy call" step in the
  // onboarding wizard. Builder/Elite skip the call and go straight to their
  // FiveM School track. Computed server-side so the client never decides the gate.
  const isEnterprise = gate.effectiveLevel >= ACCESS_LEVEL.ENTERPRISE;

  return <OnboardingClient isEnterprise={isEnterprise} />;
}

