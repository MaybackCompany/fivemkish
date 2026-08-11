import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import { entitlementsFor } from "@/lib/access-control";
import { localePathPrefix } from "@/i18n/config";

/**
 * Member gate for the FiveM School ("/school") section. These are paid written
 * guides, so every /school route must pass through here.
 *
 *  - Not logged in  → /{locale}/sign-in?callbackUrl=<the page they wanted>
 *  - Logged in but not a paying member → /{locale}/dashboard
 *
 * `callbackPath` should be the locale-prefixed path of the page being gated so
 * the user lands back on it after signing in.
 */
export async function requireSchoolMember(
  locale: string,
  callbackPath: string,
): Promise<void> {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }
  const entitlements = await entitlementsFor(session);
  if (!entitlements.isMember) {
    redirect(`${localePathPrefix(locale)}/dashboard`);
  }
}

/**
 * Render-friendly school gate: logged-out users still bounce to sign-in (they
 * need an account either way), but signed-in FREE members get `member: false`
 * back so the page renders the SchoolPaywall pitch in place instead of the old
 * silent redirect to /dashboard (a dead end with no upsell).
 */
export async function schoolMemberGate(
  locale: string,
  callbackPath: string,
): Promise<{ member: boolean }> {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }
  const entitlements = await entitlementsFor(session);
  return { member: entitlements.isMember };
}

export interface SchoolViewerAccess {
  isLoggedIn: boolean;
  isMember: boolean;
}

/**
 * Non-redirecting access read for crawlable school pages (lesson + track). The
 * page itself decides what to render: members get the full body, everyone else
 * (logged-out visitors and search crawlers included) gets a crawlable preview.
 * Never redirects, so Googlebot/GPTbot reach real content instead of /sign-in.
 */
export async function schoolViewerAccess(): Promise<SchoolViewerAccess> {
  const session = await getSession();
  if (!session?.user?.id) {
    return { isLoggedIn: false, isMember: false };
  }
  const entitlements = await entitlementsFor(session);
  return { isLoggedIn: true, isMember: entitlements.isMember };
}

