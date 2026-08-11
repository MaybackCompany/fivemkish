import type { Metadata } from "next";
import { MemberFooter } from "@/components/MemberFooter";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

export const metadata: Metadata = {
  title: "Dashboard | FiveM Coach",
  // Member-only surface. The proxy already crawler-404s non-public paths, but
  // the locale-prefixed URL (/en/dashboard) isn't matched by robots.txt's
  // left-anchored /dashboard/* rule, so carry an explicit meta noindex too.
  robots: NOINDEX_ROBOTS,
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <MemberFooter />
    </>
  );
}

