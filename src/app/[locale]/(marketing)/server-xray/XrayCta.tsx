"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";

interface XrayCtaProps {
  href: string;
  /** Slots left this month at click time, so demand can be read against the
   *  scarcity state the buyer actually saw. */
  remaining: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * The /server-xray primary CTA, split into a client component for one reason:
 * xray_checkout_clicked. It mirrors the quiz's intake_checkout_clicked so the
 * two spines (quiz -> checkout, X-Ray -> PDP -> checkout) report through the
 * same shape and Phase 1 of the offer-lead plan can compare them.
 */
export function XrayCta({ href, remaining, className, children }: XrayCtaProps) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() =>
        trackEvent("xray_checkout_clicked", {
          // Which surface sent them. Fixed string, not a prop: this component
          // renders on exactly one page, and a caller-supplied source would
          // let the vocabulary drift.
          source: "server-xray",
          remaining,
        })
      }
    >
      {children}
    </Link>
  );
}

