import type { Metadata } from "next";
import { generateHubMetadata, HubRoutePage } from "@/components/hub/hub-route";
import { schoolMemberGate } from "../../gate";
import { SchoolPaywall } from "@/components/access/school-paywall";
import { localePathPrefix } from "@/i18n/config";

// Gating reads the session cookie, so this route is request-time dynamic.
export const dynamic = "force-dynamic";

const section = "expansion";

interface PageProps {
  params: Promise<{ locale: string; slug?: string[] }>;
}

export function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return generateHubMetadata(section, { params });
}

export default async function Page({ params }: PageProps) {
  const { locale, slug = [] } = await params;
  const sub = slug.length ? `/${slug.join("/")}` : "";
  const gate = await schoolMemberGate(locale, `${localePathPrefix(locale)}/school/${section}${sub}`);
  if (!gate.member) {
    return <SchoolPaywall locale={locale} section="The Expansion track" />;
  }
  return <HubRoutePage section={section} params={Promise.resolve({ slug })} />;
}

