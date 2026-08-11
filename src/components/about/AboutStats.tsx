"use client";
// Animated credibility band for /about — the landing ProofStrip's numbers in
// the global (marketing) token system. Values SSR as static text (never a
// pre-hydration 0), then swap to NumberTicker so the four strongest numbers
// count up. Shown ONCE per page; the /company-information page carries the sources.
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Users, Package, Server, Award, type LucideIcon } from "lucide-react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { localePathPrefix } from "@/i18n/config";

interface Stat {
  value: number;
  suffix: string;
  labelKey: string;
  icon: LucideIcon;
}

const STATS: Stat[] = [
  { value: 30000, suffix: "+", labelKey: "statCommunity", icon: Users },
  { value: 60000, suffix: "+", labelKey: "statScripts", icon: Package },
  { value: 2000, suffix: "+", labelKey: "statServers", icon: Server },
  { value: 6, suffix: "x", labelKey: "statAwards", icon: Award },
];

export function AboutStats({ locale }: { locale: string }) {
  const t = useTranslations("aboutPage");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section aria-label={t("statsAriaLabel")} className="pb-14">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATS.map((s) => {
          const Ico = s.icon;
          return (
            <div
              key={s.labelKey}
              className="group relative flex flex-col items-center gap-1.5 overflow-hidden rounded-2xl border border-border bg-card p-5 text-center transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-accent/40"
            >
              <span
                aria-hidden
                className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent"
              />
              {/* dt MUST precede dd in the DOM (HTML spec; screen readers need
                  the label before the value) — order-* keeps the visual
                  icon / value / label stacking. */}
              <span className="order-1 grid h-9 w-9 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
                <Ico className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              <dt className="order-3 text-xs text-muted-foreground">{t(s.labelKey)}</dt>
              <dd className="order-2 mt-1 font-display text-2xl font-semibold leading-none text-foreground">
                {mounted ? (
                  <>
                    <NumberTicker value={s.value} />
                    {s.suffix}
                  </>
                ) : (
                  `${s.value.toLocaleString("en-US")}${s.suffix}`
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        {t("statsSourceNote")}{" "}
        <Link
          href={`${localePathPrefix(locale)}/company-information`}
          className="font-medium text-accent underline-offset-2 transition-colors hover:underline"
        >
          {t("statsSourceLink")}
        </Link>
      </p>
    </section>
  );
}

export default AboutStats;

