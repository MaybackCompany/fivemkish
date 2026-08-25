"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

export function CommandCenter() {
  const t = useTranslations("commandCenter");

  return (
    <aside className="command-center" aria-label={t("chrome.ariaLabel")}>
      <div className="command-center__media">
        <Image
          src="/landing-v2-assets/hero-command-center.avif"
          alt={t("screen.imgAlt")}
          fill
          sizes="(min-width: 1024px) 560px, 92vw"
          priority
        />
      </div>

      <style>{`
        .command-center {
          width: 100%;
          overflow: hidden;
          border: 1px solid color-mix(in oklab, var(--accent) 18%, var(--border-strong));
          border-radius: var(--r-xl);
          background: var(--surface);
        }

        .command-center__media {
          position: relative;
          aspect-ratio: 16 / 9;
          background: var(--surface-2);
        }

        .command-center__media img {
          object-fit: contain;
        }
      `}</style>
    </aside>
  );
}

export default CommandCenter;
