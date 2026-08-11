"use client";

import {
  Server,
  Code2,
  Headset,
  Coins,
  ShoppingBag,
  Users,
  Check,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

const BRAND_LOGO = {
  goodleaf: "/r2-cache/1763122256_diseosinttulo_10_.webp",
  windows: "/logos/brands/windows11.svg",
  linux: "/logos/brands/linux.svg",
  qbcore: "/logos/brands/qbcore-mark.webp",
  qbox: "/logos/brands/qbox-logo.webp",
  esx: "/logos/brands/esx-black.webp",
  lua: "/logos/brands/lua.gif",
  discord: "/logos/brands/discord.svg",
  github: "/logos/brands/github.svg",
  vscode: "/logos/brands/vscode.svg",
  tebex: "/logos/brands/tebex-black.webp",
  quasarStore: "/logos/quasar-store-mini2.webp",
} as const;

const DISPLAY_FONT: React.CSSProperties = { fontFamily: "var(--font-display)" };
const MONO_FONT: React.CSSProperties = { fontFamily: "var(--font-mono)" };

interface LogoSpec {
  src: string;
  alt: string;
  /** i18n key for the displayed alt text; falls back to `alt` when unset. */
  altKey?: string;
  /** White-on-transparent silhouette marks need flattening to black so they
   *  stay legible on the chip's constant white ground (e.g. QBCore). */
  mono?: boolean;
}

interface BentoCard {
  id: string;
  icon: LucideIcon;
  logos: LogoSpec[];
  /** True when the card shows a text label badge (from the catalog). The
   *  hand-written per-card EUR worth badges were retired 2026-08-09 (owner:
   *  zero invented value arithmetic) — cards without a label show no badge. */
  hasValueLabel?: boolean;
}

const CARDS: BentoCard[] = [
  {
    id: "infra",
    icon: Server,
    logos: [
      { src: BRAND_LOGO.goodleaf, alt: "GoodLeaf" },
      { src: BRAND_LOGO.linux, alt: "Linux" },
      { src: BRAND_LOGO.windows, alt: "Windows" },
    ],
  },
  {
    id: "scripts",
    icon: Code2,
    logos: [
      { src: BRAND_LOGO.qbcore, alt: "QBCore", mono: true },
      { src: BRAND_LOGO.qbox, alt: "Qbox" },
      { src: BRAND_LOGO.esx, alt: "ESX" },
      { src: BRAND_LOGO.lua, alt: "Lua" },
    ],
  },
  {
    id: "training",
    icon: Headset,
    logos: [
      { src: BRAND_LOGO.vscode, alt: "VS Code" },
      { src: BRAND_LOGO.discord, alt: "Discord" },
      { src: BRAND_LOGO.github, alt: "GitHub" },
    ],
  },
  {
    id: "tebex",
    icon: Coins,
    logos: [{ src: BRAND_LOGO.tebex, alt: "Tebex", mono: true }],
  },
  {
    id: "store",
    icon: ShoppingBag,
    logos: [{ src: BRAND_LOGO.discord, alt: "Member store", altKey: "cards.store.logoAlt" }],
    hasValueLabel: true,
  },
  {
    id: "community",
    icon: Users,
    logos: [{ src: BRAND_LOGO.discord, alt: "Discord" }],
    hasValueLabel: true,
  },
];

/* Tidy, static logo chip, no float, no ambient noise. */
function LogoChip({ logo }: { logo: LogoSpec }) {
  const t = useTranslations("bentoPerks");
  const alt = logo.altKey ? t(logo.altKey) : logo.alt;
  return (
    <span className="bento-logo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo.src}
        alt={alt}
        loading="lazy"
        className="object-contain"
        style={logo.mono ? { filter: "brightness(0)" } : undefined}
      />
    </span>
  );
}

export function BentoPerksSection() {
  const t = useTranslations("bentoPerks");
  return (
    <section className="bg-transparent">
      <div className="mx-auto max-w-[1200px] px-6">
        {/* Heading */}
        <div className="section-head reveal">
          <span className="t-eyebrow"><span className="dot" /> {t("heading.eyebrow")}</span>
          <h2 className="t-h1 section-head__title">{t("heading.title")}</h2>
          <p>
            {t("heading.body")}
          </p>
        </div>

        {/* Value stack, calm cards, value badged clearly (never over the logos) */}
        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((card, i) => {
            const Icon = card.icon;
            return (
              <article
                key={card.id}
                className="bento-card reveal group/card"
                style={{ ["--reveal-delay" as string]: `${i * 70}ms` }}
              >
                {/* Top row: category + value (separated, no overlap) */}
                <div className="flex items-start justify-between gap-3">
                  <span className="bento-eyebrow">
                    <span className="bento-eyebrow__icon">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    {t(`cards.${card.id}.eyebrow`)}
                  </span>

                  {card.hasValueLabel && (
                    <span className="bento-value bento-value--label" style={MONO_FONT}>
                      {t(`cards.${card.id}.valueLabel`)}
                    </span>
                  )}
                </div>

                {/* Logos, tidy row, calm */}
                <div className="mt-4 flex items-center gap-2">
                  {card.logos.map((logo) => (
                    <LogoChip key={logo.alt} logo={logo} />
                  ))}
                </div>

                {/* Title + body */}
                <h3 className="mt-4 text-[17px] font-bold leading-[1.22] tracking-[-0.018em] text-foreground" style={DISPLAY_FONT}>
                  {t(`cards.${card.id}.title`)}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-muted-foreground">{t(`cards.${card.id}.body`)}</p>

                {/* Footer, reinforces "you get this", not "unlock" */}
                <div className="mt-auto flex items-center gap-2 border-t pt-3" style={{ borderColor: "var(--bento-divider)" }}>
                  <Check className="h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                  <span className="text-[11px] font-semibold tracking-normal" style={{ color: "var(--bento-footer-color)" }}>
                    {t(`cards.${card.id}.footer`)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* The total, the value-stack payoff + anchor */}
        <div className="bento-total reveal" style={{ ["--reveal-delay" as string]: "120ms" }}>
          <div className="bento-total__inner">
            <div className="bento-total__left">
              <span className="t-eyebrow"><span className="dot" /> {t("total.eyebrow")}</span>
            </div>
            <div className="bento-total__divider" aria-hidden="true" />
            <div className="bento-total__right">
              <div className="bento-total__free" style={DISPLAY_FONT}>
                {t("total.free")}
              </div>
              <p className="bento-total__note">
                {t("total.note")}
              </p>
            </div>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold not-italic" style={{ color: "var(--text)" }}>{t("guarantee.label")}</span>{" "}
          {t("guarantee.body")}
        </p>
      </div>

      <style>{`
        :root, [data-theme="light"] {
          --bento-surface: rgba(255, 255, 255, 0.66);
          --bento-border: rgba(20, 18, 10, 0.10);
          --bento-logo-bg: rgba(20, 18, 10, 0.04);
          --bento-logo-border: rgba(20, 18, 10, 0.10);
          --bento-divider: rgba(20, 18, 10, 0.10);
          --bento-footer-color: rgba(20, 18, 10, 0.62);
          --bento-total-bg: rgba(255, 255, 255, 0.7);
          /* Money/value = "savings", not "action". Green so the price-anchor
             numbers stop competing with the blue CTAs. */
          --bento-value-fg: var(--success);
          --bento-value-soft: color-mix(in oklab, var(--success) 12%, transparent);
          --bento-value-ring: color-mix(in oklab, var(--success) 30%, transparent);
        }
        [data-theme="dark"] {
          --bento-surface: rgba(18, 20, 28, 0.55);
          --bento-border: rgba(255, 255, 255, 0.08);
          --bento-logo-bg: rgba(255, 255, 255, 0.04);
          --bento-logo-border: rgba(255, 255, 255, 0.09);
          --bento-divider: rgba(255, 255, 255, 0.08);
          --bento-footer-color: rgba(255, 255, 255, 0.60);
          --bento-total-bg: rgba(18, 20, 28, 0.6);
          --bento-value-fg: var(--success);
          --bento-value-soft: color-mix(in oklab, var(--success) 14%, transparent);
          --bento-value-ring: color-mix(in oklab, var(--success) 34%, transparent);
        }

        .bento-card {
          position: relative;
          display: flex;
          flex-direction: column;
          padding: 22px;
          border-radius: 20px;
          border: 1px solid var(--bento-border);
          background: var(--bento-surface);
          transition: transform 200ms cubic-bezier(.2,.7,.2,1), border-color 200ms ease;
        }
        .bento-card:hover {
          transform: translateY(-3px);
          border-color: var(--orange-ring);
        }

        .bento-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0;
          color: var(--orange-text);
        }
        .bento-eyebrow__icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px; height: 26px;
          border-radius: 8px;
          color: var(--orange-text);
          background: var(--orange-soft);
          border: 1px solid var(--orange-ring);
        }

        .bento-value {
          display: inline-flex;
          flex-direction: column;
          align-items: flex-end;
          line-height: 1;
          padding: 7px 11px;
          border-radius: 12px;
          background: var(--bento-value-soft);
          border: 1px solid var(--bento-value-ring);
          white-space: nowrap;
        }
        .bento-value__amt { font-size: 18px; font-weight: 800; color: var(--bento-value-fg); letter-spacing: -0.01em; }
        .bento-value__lbl { font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0; color: var(--bento-value-fg); opacity: 0.7; margin-top: 3px; }
        .bento-value--label {
          flex-direction: row;
          align-items: center;
          font-size: 10.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0;
          color: var(--bento-value-fg);
        }

        .bento-logo {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 44px; height: 44px;
          border-radius: 11px;
          /* Constant white ground so brand marks (incl. dark logos like GitHub
             and the ESX wordmark) stay legible in BOTH themes. */
          background: #ffffff;
          border: 1px solid var(--bento-logo-border);
          flex: none;
          padding: 7px;
        }
        .bento-logo img { width: 100%; height: 100%; object-fit: contain; }

        /* Total band, the value-stack payoff */
        .bento-total {
          margin-top: 32px;
          border-radius: 22px;
          border: 1px solid var(--bento-value-ring);
          background:
            radial-gradient(120% 140% at 0% 0%, color-mix(in oklab, var(--success) 9%, transparent), transparent 55%),
            var(--bento-total-bg);
        }
        .bento-total__inner {
          display: flex;
          align-items: center;
          gap: 28px;
          padding: 28px 32px;
          flex-wrap: wrap;
        }
        .bento-total__left { display: flex; flex-direction: column; gap: 8px; }
        .bento-total__amount {
          font-size: clamp(44px, 6vw, 68px);
          font-weight: 800;
          line-height: 1;
          letter-spacing: -0.03em;
          color: var(--bento-value-fg);
        }
        .bento-total__plus { font-size: 0.55em; vertical-align: super; margin-left: 2px; }
        .bento-total__divider { width: 1px; align-self: stretch; background: var(--bento-divider); }
        .bento-total__right { flex: 1; min-width: 240px; }
        .bento-total__free { font-size: clamp(20px, 2.4vw, 26px); font-weight: 700; letter-spacing: -0.02em; color: var(--text); line-height: 1.15; }
        .bento-total__note { margin-top: 8px; font-size: 14px; line-height: 1.55; color: var(--text-mute); }
        @media (max-width: 640px) {
          .bento-total__divider { display: none; }
          .bento-total__inner { gap: 18px; }
        }
      `}</style>
    </section>
  );
}

export default BentoPerksSection;

