import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

export const metadata: Metadata = {
  title: "Account | FiveM Coach",
  // Member-only surface; see dashboard/layout.tsx for why meta noindex is
  // needed on top of the proxy crawler-404 (robots.txt is left-anchored).
  robots: NOINDEX_ROBOTS,
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

