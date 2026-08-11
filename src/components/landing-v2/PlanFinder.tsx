"use client";
/* ===== Plan Finder launchpad (#get-plan) =====
   The single entry point every hero/nav/section CTA scrolls to. Runs the
   Server Checkup inline: questions -> gate -> plan recommendation + book-a-call,
   all on this page. No redirect, no duplicate quiz elsewhere on the flow. */
import { useLocale, useTranslations } from "next-intl";
import { ServerCheckup } from "@/components/checkup/ServerCheckup";
import { localizedPath } from "@/lib/member-navigation";

export function PlanFinder() {
  const t = useTranslations("planFinder");
  const locale = useLocale();
  const checkoutBase = localizedPath(locale, "/checkout");

  return (
    <section id="get-plan" style={{ contentVisibility: "auto", containIntrinsicSize: "0 640px" }}>
      <div className="wrap">
        <div className="section-head reveal">
          <span className="t-eyebrow"><span className="dot" /> {t("eyebrow")}</span>
          <h2 className="t-h1" style={{ marginTop: 10 }}>{t("heading")}</h2>
          <p>{t("subheading")}</p>
        </div>

        <div className="pf-mount reveal">
          <ServerCheckup checkoutBase={checkoutBase} />
        </div>
      </div>

      <style>{`
        .pf-mount { max-width: 640px; margin: 30px auto 0; }
      `}</style>
    </section>
  );
}

export default PlanFinder;

