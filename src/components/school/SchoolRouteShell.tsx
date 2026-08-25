"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/header";
import { MemberShell } from "@/components/account/MemberShell";
import { SiteBannerBar } from "@/components/SiteBannerBar";

interface SchoolRouteShellProps {
  children: ReactNode;
  publicFooter: ReactNode;
}

/**
 * The School index is an acquisition surface, while its deeper routes are
 * learning/product surfaces. Keeping that boundary here prevents the public
 * header/footer from appearing inside paid lessons without duplicating route
 * content or changing any access checks.
 */
export function isSchoolIndexPath(pathname: string | null): boolean {
  const segments = (pathname ?? "").split("/").filter(Boolean);
  return segments.at(-1) === "school" && segments.length <= 2;
}

export function SchoolRouteShell({
  children,
  publicFooter,
}: SchoolRouteShellProps) {
  const pathname = usePathname();

  if (isSchoolIndexPath(pathname)) {
    return (
      <div className="lv2-root lv3-root fcm-marketing-scope school-route-public">
        <div className="lv2-content">
          <Header />
          <div id="main-content" className="fqs school-public" style={{ paddingTop: 96 }}>
            {children}
          </div>
          {publicFooter}
        </div>
        <SiteBannerBar />
      </div>
    );
  }

  return (
    <MemberShell>
      <div id="main-content" className="fqs dark-canvas school-route-member">
        {children}
      </div>
    </MemberShell>
  );
}
