"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";

interface XrayOfferCtaProps {
  href: string;
  label: string;
  remaining: number;
  source: "home-v3-hero" | "home-v3-walkthrough" | "home-v3-closing" | "home-v3-nav";
  className?: string;
}

export function XrayOfferCta({
  href,
  label,
  remaining,
  source,
  className,
}: XrayOfferCtaProps) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() =>
        trackEvent("xray_checkout_clicked", {
          source,
          remaining,
        })
      }
    >
      {label}
    </Link>
  );
}

