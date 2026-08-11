"use client";

import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { getConsent, setConsent, type ConsentChoice } from "@/lib/consent";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

// GDPR/ePrivacy consent banner. Non-essential analytics cookies (PostHog) stay
// off until the visitor accepts. Shown only when no choice has been recorded.
export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setVisible(getConsent() === null);
  }, []);

  if (!visible || isNorthStarPreviewPath(pathname)) return null;
  // The quiz email-gate submit sits at the bottom of the viewport; this fixed
  // banner (z-9998) overlaps it and swallows the money click. Suppress it on the
  // quiz only (consent still shows on every other route).
  if (pathname.startsWith("/quiz")) return null;

  const choose = (choice: ConsentChoice) => {
    setConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      aria-describedby="cookie-consent-desc"
      className="fixed inset-x-0 bottom-16 z-[9998] flex justify-center px-4 pb-4 md:bottom-0"
    >
      <div className="flex w-full max-w-3xl flex-col gap-3 rounded-xl border border-white/10 bg-neutral-900/95 p-4 text-sm text-neutral-200 shadow-2xl backdrop-blur sm:flex-row sm:items-center sm:gap-4 sm:p-5">
        <div className="flex flex-1 items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-amber-300/20 bg-amber-300/10 text-amber-300"
          >
            <Cookie className="size-5" strokeWidth={2} />
          </span>
          <p id="cookie-consent-desc" className="leading-relaxed">
            Real quick: we use cookies. The essential ones keep the site
            running. Flip on analytics and you show us what actually helps, so we
            make this faster and better for you. Your call.{" "}
            <Link
              href="/privacy"
              className="font-medium text-white underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="rounded-lg border border-white/15 px-4 py-2 font-medium text-neutral-200 transition-colors hover:bg-white/5"
          >
            Essentials only
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-lg bg-white px-4 py-2 font-semibold text-neutral-900 transition-colors hover:bg-neutral-200"
          >
            Count me in
          </button>
        </div>
      </div>
    </div>
  );
}

