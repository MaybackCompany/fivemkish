"use client";

import { useEffect, useState } from "react";
import { Cookie } from "@/components/icons";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { getConsent, setConsent, type ConsentChoice } from "@/lib/consent";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

// GDPR/ePrivacy consent banner. Analytics and marketing attribution stay off
// until the visitor accepts. Shown only when no choice has been recorded.
export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("cookieConsent");

  useEffect(() => {
    setVisible(getConsent() === null);
  }, []);

  if (!visible || isNorthStarPreviewPath(pathname)) return null;
  // The quiz email-gate submit sits at the bottom of the viewport. Suppress the
  // banner there so the primary conversion action remains reachable.
  if (pathname.startsWith("/quiz")) return null;

  const choose = (choice: ConsentChoice) => {
    setConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="region"
      aria-label={t("label")}
      aria-describedby="cookie-consent-desc"
      className="fixed inset-x-0 bottom-0 z-[9998] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4"
    >
      <div className="flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 text-sm text-card-foreground shadow-xl backdrop-blur-md sm:flex-row sm:items-center sm:gap-4 sm:p-4">
        <div className="flex flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 hidden size-9 shrink-0 place-items-center rounded-full border border-border bg-muted text-primary sm:grid"
          >
            <Cookie className="size-5" strokeWidth={2} />
          </span>
          <p id="cookie-consent-desc" className="leading-5">
            {t("body")}{" "}
            <Link
              href="/privacy"
              className="font-medium text-foreground underline underline-offset-2"
            >
              {t("privacy")}
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="min-h-11 flex-1 rounded-full border border-border px-4 py-2 font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none"
          >
            {t("reject")}
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="min-h-11 flex-1 rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none"
          >
            {t("accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
