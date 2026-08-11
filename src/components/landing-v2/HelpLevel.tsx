"use client";
/* ===== Choose your help level, early segmentation =====
   Three buyer-statement cards: learn, audit (recommended), build.
   Visitors self-select before methodology or pricing. Each card opens
   with a signature visual (course shelf / scan ring / build tasks) so
   the paths read at a glance, BuildStack-style, not as three text boxes. */
import { useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics";
import { Icon, type IconKey } from "./icons";
import { SectionIntro } from "./SectionIntro";

interface HelpPath {
  key: string;
  inside: IconKey[];
  href: string;
  recommended?: boolean;
  premium?: boolean;
  secondary?: { href: string };
}

// Mirrors the three priced tiers (Builder / Elite / Enterprise) so the owner
// meets ONE taxonomy, and every primary CTA points at the single quiz spine
// (#get-plan). The free server audit is demoted to a secondary link on the
// recommended card. (Rebuilt from the old "Learn the Stack / Courses" cards,
// which broke the locked no-course lexicon.) Copy lives in the "helpLevel"
// i18n namespace, keyed off `paths.<key>`.
const PATHS: HelpPath[] = [
  {
    key: "diy",
    inside: ["Book", "Map", "Users"],
    href: "#get-plan",
  },
  {
    key: "withus",
    inside: ["Headset", "Map", "Users"],
    href: "#get-plan",
    recommended: true,
    secondary: { href: "/checkup" },
  },
  {
    key: "foryou",
    inside: ["Layers", "Code", "Bolt"],
    href: "#get-plan",
    premium: true,
  },
];

/* Signature visual per path. Pure CSS + the shared icon set; the build card
   gets the working astronaut from section 04 so "we build it" is literal. */
function PathVisual({ pathKey }: { pathKey: string }) {
  const t = useTranslations("helpLevel");
  if (pathKey === "diy") {
    const learnRows = ["Lua basics", "server.cfg", "First launch"];
    const learnLabels = [t("visuals.diy.row1"), "server.cfg", t("visuals.diy.row3")];
    return (
      <div className="hl-vis" aria-hidden="true">
        <span className="hl-vis__grid" />
        <span className="hl-vis__halo" />
        <div className="hl-learn">
          {learnRows.map((row, i) => (
            <div key={row} className="hl-learn__row hl-anim" style={{ animationDelay: `${i * 140}ms` }}>
              <span className="hl-learn__tick"><Icon.Check /></span>
              <span className="hl-learn__bar" style={{ width: `${78 - i * 16}%` }} />
              <span className="hl-learn__label">{learnLabels[i]}</span>
            </div>
          ))}
        </div>
        <span className="hl-vis__glyph"><Icon.Book /></span>
      </div>
    );
  }
  if (pathKey === "withus") {
    return (
      <div className="hl-vis hl-vis--audit" aria-hidden="true">
        <span className="hl-vis__grid" />
        <span className="hl-vis__halo" />
        <span className="hl-scan__ring" />
        <span className="hl-scan__ring hl-scan__ring--2" />
        <span className="hl-vis__glyph hl-vis__glyph--accent"><Icon.Crosshair /></span>
        <span className="hl-scan__flag hl-scan__flag--a hl-anim" style={{ animationDelay: "120ms" }}>{t("visuals.withus.flagA")}</span>
        <span className="hl-scan__flag hl-scan__flag--b hl-anim" style={{ animationDelay: "320ms" }}>{t("visuals.withus.flagB")}</span>
      </div>
    );
  }
  const buildTasks = [t("visuals.foryou.task1"), t("visuals.foryou.task2"), t("visuals.foryou.task3")];
  return (
    <div className="hl-vis hl-vis--build" aria-hidden="true">
      <span className="hl-vis__grid" />
      <span className="hl-vis__halo" />
      <div className="hl-build__kishi">
        <Image src="/landing-v2-assets/kishi.png" alt="" width={118} height={153} />
      </div>
      <div className="hl-build__tasks">
        {buildTasks.map((label, i) => (
          <div key={label} className="hl-build__task hl-anim" style={{ animationDelay: `${i * 160}ms` }}>
            <span className="hl-build__tick"><Icon.Check /></span>
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpLevel() {
  const t = useTranslations("helpLevel");
  const sectionRef = useRef<HTMLElement | null>(null);

  // Gate scan-ring and float animations while section is off-screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      sectionRef.current?.classList.add("in-view");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          el.classList.toggle("in-view", e.isIntersecting);
        });
      },
      { rootMargin: "120px 0px 120px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="paths" ref={sectionRef} style={{ contentVisibility: "auto", containIntrinsicSize: "0 640px" }}>
      <div className="wrap">
        <SectionIntro
          eyebrow={t("eyebrow")}
          title={t("headline")}
          description={t("sub")}
        />

        <div className="hl-grid">
          {PATHS.map((p, i) => (
            <article
              key={p.key}
              className={"hl-card reveal" + (p.recommended ? " hl-card--rec" : "") + (p.premium ? " hl-card--prem" : "")}
              style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}
            >
              {p.recommended && <span className="hl-badge">{t("badgeRecommended")}</span>}
              {p.premium && <span className="hl-badge hl-badge--prem">{t("badgePremium")}</span>}

              <PathVisual pathKey={p.key} />

              <span className="hl-tier">{t(`paths.${p.key}.tier`)}</span>
              <h3 className="hl-title">{t(`paths.${p.key}.title`)}</h3>
              <p className="hl-statement">{`"${t(`paths.${p.key}.statement`)}"`}</p>
              <p className="hl-promise">{t(`paths.${p.key}.promise`)}</p>

              <ul className="hl-inside">
                {p.inside.map((icon, idx) => {
                  const G = Icon[icon];
                  return (
                    <li key={icon}>
                      <span className="hl-inside__ic"><G /></span>
                      {t(`paths.${p.key}.inside${idx + 1}`)}
                    </li>
                  );
                })}
              </ul>

              {p.href.startsWith("#") ? (
                <a
                  href={p.href}
                  className={"hl-cta" + (p.recommended ? " hl-cta--solid" : "") + (p.premium ? " hl-cta--dark" : "")}
                  onClick={() => trackEvent("help_level_cta_click", { path: p.key })}
                >
                  {t("cta")}
                </a>
              ) : (
                <Link
                  href={p.href}
                  prefetch
                  className={"hl-cta" + (p.recommended ? " hl-cta--solid" : "") + (p.premium ? " hl-cta--dark" : "")}
                  onClick={() => trackEvent("help_level_cta_click", { path: p.key })}
                >
                  {t("cta")}
                </Link>
              )}

              {/* i18n Link locale-prefixes by itself — localizedPath() here
                  double-prefixed to /en/en/checkup (broken on prod). */}
              {p.secondary && (
                <Link
                  href={p.secondary.href}
                  prefetch
                  className="hl-secondary"
                  style={{ display: "block", marginTop: 8, fontSize: 12.5, textAlign: "center", color: "var(--text-mute)", textDecoration: "underline", textUnderlineOffset: 2 }}
                >
                  {t(`paths.${p.key}.secondary`)}
                </Link>
              )}
            </article>
          ))}
        </div>
      </div>

      <style>{`
        .hl-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 34px; }
        .hl-card {
          position: relative; display: flex; flex-direction: column; gap: 10px;
          border: 1px solid var(--border); border-radius: var(--r-lg);
          background: color-mix(in oklab, var(--surface) 82%, transparent);
          padding: 16px 22px 22px;
          transition: transform var(--dur-ui) cubic-bezier(.2,.7,.2,1), border-color var(--dur-ui) ease;
        }
        .hl-card:hover { transform: translateY(-3px); border-color: color-mix(in oklab, var(--accent) 30%, var(--border)); }
        /* recommended card wins the visual fight: forward + accent ring + lift */
        .hl-card--rec {
          border-color: var(--accent-line);
          background: color-mix(in oklab, var(--accent-ghost) 40%, var(--surface));
          transform: translateY(-8px);
          box-shadow:
            0 0 0 1px color-mix(in oklab, var(--accent) 32%, transparent),
            0 18px 40px -22px color-mix(in oklab, var(--accent) 45%, transparent);
          z-index: 1;
        }
        .hl-card--rec:hover { transform: translateY(-11px); }
        .hl-card--prem { border-style: dashed; }
        .hl-badge {
          position: absolute; top: -11px; left: 20px; z-index: 2; padding: 3px 10px; border-radius: var(--r-pill);
          background: var(--accent); color: var(--accent-ink);
          font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0; text-transform: uppercase;
        }
        .hl-badge--prem { background: var(--surface-3); color: var(--text-mute); border: 1px solid var(--border-strong); }

        /* ---- signature visual zone ---- */
        .hl-vis {
          position: relative; height: 116px; margin: 4px -8px 6px;
          border-radius: var(--r-md); overflow: hidden;
          border: 1px solid color-mix(in oklab, var(--border) 80%, transparent);
          background: color-mix(in oklab, var(--bg) 60%, var(--surface));
          display: grid; place-items: center;
        }
        .hl-vis__grid {
          position: absolute; inset: 0; pointer-events: none; opacity: 0.55;
          background-image:
            linear-gradient(var(--grid-line) 1px, transparent 1px),
            linear-gradient(90deg, var(--grid-line) 1px, transparent 1px);
          background-size: 22px 22px;
          mask-image: radial-gradient(70% 80% at 50% 50%, #000 30%, transparent 90%);
          -webkit-mask-image: radial-gradient(70% 80% at 50% 50%, #000 30%, transparent 90%);
        }
        .hl-vis__halo {
          position: absolute; inset: 0; pointer-events: none; opacity: 0.5;
          background: radial-gradient(55% 70% at 50% 50%, color-mix(in oklab, var(--accent) 18%, transparent), transparent 72%);
        }
        .hl-vis__glyph {
          position: relative; z-index: 1;
          display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--r-md);
          background: var(--surface-2); border: 1px solid var(--border-strong); color: var(--text-mute);
        }
        .hl-vis__glyph--accent { background: var(--accent); border-color: transparent; color: var(--accent-ink); }
        .hl-vis__glyph svg { width: 19px; height: 19px; }

        /* learn: course rows completing */
        .hl-learn { position: absolute; inset: 14px 14px 14px 14px; z-index: 1; display: flex; flex-direction: column; gap: 9px; justify-content: center; }
        .hl-learn__row { display: flex; align-items: center; gap: 8px; }
        .hl-learn__tick {
          display: grid; place-items: center; width: 16px; height: 16px; border-radius: var(--r-pill);
          background: color-mix(in oklab, var(--success, var(--accent)) 22%, transparent);
          color: var(--success, var(--accent)); flex: none;
        }
        .hl-learn__tick svg { width: 10px; height: 10px; }
        .hl-learn__bar { height: 6px; border-radius: var(--r-pill); background: var(--surface-3); }
        .hl-learn__label { font-family: var(--font-mono); font-size: 9px; color: var(--text-dim); white-space: nowrap; }
        .hl-vis .hl-vis__glyph { position: absolute; right: 12px; bottom: 10px; width: 30px; height: 30px; border-radius: var(--r-sm); }
        .hl-vis .hl-vis__glyph svg { width: 15px; height: 15px; }
        .hl-vis--audit .hl-vis__glyph { position: relative; right: auto; bottom: auto; width: 44px; height: 44px; }
        .hl-vis--audit .hl-vis__glyph svg { width: 21px; height: 21px; }

        /* audit: scan rings + finding flags */
        .hl-scan__ring {
          position: absolute; width: 64px; height: 64px; border-radius: var(--r-pill);
          border: 1px solid color-mix(in oklab, var(--accent) 55%, transparent);
          animation: hl-scan 2.6s ease-out infinite;
          animation-play-state: paused;
        }
        .hl-scan__ring--2 { animation-delay: 1.3s; }
        /* motion-for-everyone: was gated on no-preference, now unconditional */
        #paths.in-view .hl-scan__ring { animation-play-state: running; }
        @keyframes hl-scan {
          from { transform: scale(0.6); opacity: 0.9; }
          to   { transform: scale(2.1); opacity: 0; }
        }
        .hl-scan__flag {
          position: absolute; z-index: 1; padding: 3px 8px; border-radius: var(--r-pill);
          font-family: var(--font-mono); font-size: 9.5px; letter-spacing: 0;
          background: var(--surface-2); border: 1px solid var(--border-strong); color: var(--text-mute);
        }
        .hl-scan__flag--a { top: 16px; left: 14px; }
        .hl-scan__flag--b { bottom: 14px; right: 14px; }

        /* build: mini astronaut + completed tasks */
        .hl-vis--build { grid-template-columns: auto 1fr; place-items: stretch; }
        .hl-build__kishi { position: absolute; left: 6px; bottom: -6px; width: 86px; z-index: 1; }
        .hl-build__kishi img { width: 100%; height: auto; animation: hl-float 4s ease-in-out infinite; animation-play-state: paused; }
        /* motion-for-everyone: was gated on no-preference, now unconditional */
        #paths.in-view .hl-build__kishi img { animation-play-state: running; }
        @keyframes hl-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        .hl-build__tasks { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); z-index: 1; display: flex; flex-direction: column; gap: 7px; }
        .hl-build__task {
          display: flex; align-items: center; gap: 7px; padding: 4px 9px; border-radius: var(--r-sm);
          background: color-mix(in oklab, var(--surface-2) 85%, transparent);
          border: 1px solid var(--border);
          font-family: var(--font-mono); font-size: 9.5px; color: var(--text-mute); white-space: nowrap;
        }
        .hl-build__tick { display: grid; place-items: center; width: 13px; height: 13px; border-radius: var(--r-pill); background: var(--accent); color: var(--accent-ink); flex: none; }
        .hl-build__tick svg { width: 8px; height: 8px; }

        /* entrance for visual fragments. Runs on its own timeline (forwards
           fill) so no reveal-state dependency can ever leave a row invisible;
           the card-level reveal still staggers the composition. */
        .hl-anim { opacity: 0; transform: translateY(6px); animation: hl-in 360ms cubic-bezier(.2,.7,.2,1) forwards; }
        @keyframes hl-in { to { opacity: 1; transform: none; } }

        .hl-tier { font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); margin: 2px 0 -2px; }
        .hl-title { margin: 4px 0 0; font-family: var(--font-display); font-weight: 700; font-size: 19px; color: var(--text); }
        .hl-statement { margin: 0; font-size: 13.5px; line-height: 1.5; color: var(--text); font-style: italic; }
        .hl-promise { margin: 0; font-size: 13.5px; line-height: 1.55; color: var(--text-mute); }
        .hl-inside { list-style: none; margin: 2px 0 0; padding: 0; display: flex; flex-direction: column; gap: 7px; flex: 1; }
        .hl-inside li { display: flex; align-items: center; gap: 9px; font-size: 12.5px; color: var(--text-mute); }
        .hl-inside__ic {
          display: grid; place-items: center; width: 22px; height: 22px; border-radius: 7px; flex: none;
          background: color-mix(in oklab, var(--accent) 12%, transparent); color: var(--accent);
        }
        .hl-inside__ic svg { width: 12px; height: 12px; }
        .hl-cta {
          display: inline-flex; align-items: center; justify-content: center; gap: 7px; margin-top: 8px;
          padding: 10px 16px; border-radius: var(--r-pill); text-decoration: none;
          border: 1px solid var(--border-strong); color: var(--text);
          font-family: var(--font-display); font-weight: 700; font-size: 13.5px;
          transition: transform var(--dur-tap) ease, border-color var(--dur-tap) ease, background-color var(--dur-tap) ease;
        }
        .hl-cta:hover { transform: translateY(-1px); border-color: var(--accent-line); }
        .hl-cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        /* primary (audit) CTA: solid accent, no arrow (Directive 4: CTAs never carry arrows) */
        .hl-cta--solid { background: var(--accent); border-color: transparent; color: var(--accent-ink); }
        .hl-cta--solid:hover { background: var(--accent-hover); }
        /* premium (build) CTA: solid dark, third visual tier */
        .hl-cta--dark {
          background: var(--surface-3); border-color: var(--border-strong); color: var(--text);
        }
        .hl-cta--dark:hover { background: var(--surface-2); border-color: var(--accent-line); }
        @media (max-width: 960px) {
          .hl-grid { grid-template-columns: 1fr; }
          .hl-card--rec { order: -1; transform: none; }
          .hl-card--rec:hover { transform: translateY(-3px); }
        }
        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </section>
  );
}

export default HelpLevel;

