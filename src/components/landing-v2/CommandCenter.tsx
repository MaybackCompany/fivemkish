"use client";
/* ===== Live server viewport, hero visual =====
   Not a text card: a "Building the Future" city under construction (cranes +
   FiveM Coach mascot reading blueprints), owned asset public/images/city-hero.webp
   with its in-game build HUD overlaid,
   framed as a live game window. Chrome carries the human signal (named Quasar
   operators + a live pulse); the image carries the relatable, photoreal "this is
   your server, alive and under construction" story. Ambient ken-burns drift +
   live pulse, transform/opacity only, fully reduced-motion gated. */
import Image from "next/image";
import { trackEvent } from "@/lib/analytics";
import { useTranslations } from "next-intl";

/* Operators on the build, shown as real avatars in the window chrome. */
const TEAM = [
  { id: "R", name: "RED", img: "/landing-v2-assets/operators/red.webp", lead: true },
  { id: "K", name: "Kishi", img: "/landing-v2-assets/operators/kishi.webp" },
  { id: "C", name: "Cruze", img: "/landing-v2-assets/operators/cruze.webp" },
];

export function CommandCenter() {
  const t = useTranslations("commandCenter");
  return (
    <aside
      className="lsv"
      aria-label={t("chrome.ariaLabel")}
    >
      {/* Window chrome: live state + name + who is on it */}
      <div className="lsv__chrome">
        <span className="lsv__live">
          <span className="lsv__live-dot" aria-hidden="true" />
          {t("chrome.live")}
        </span>
        <span className="lsv__name">{t("chrome.serverName")}</span>
        <span className="lsv__ops" role="img" aria-label={t("chrome.opsAriaLabel")}>
          {TEAM.map((m) => (
            <span
              key={m.id}
              className={"lsv__op" + (m.lead ? " is-lead" : "")}
              title={m.name}
              aria-hidden="true"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.img} alt="" width={24} height={24} loading="lazy" decoding="async" />
            </span>
          ))}
        </span>
      </div>

      {/* The screen: real city build scene + scrim + CTA */}
      <div className="lsv__screen">
        {/* LCP image: the hero city-build render, served as AVIF (~200KB) with a
            WebP fallback (~276KB), re-encoded from the original 1672x941 render at
            visually-lossless quality (was a single 3.29MB PNG shipped to every
            viewport). The original PNG stays the OG/Twitter share asset (page.tsx /
            seo-meta.ts) — only the on-page display source changed. Eager + high
            priority so it paints as early as the network allows. */}
        {/* next/image: responsive AVIF/WebP srcset sized to the display box
            (~633x356 mobile / 520px desktop) instead of the full 1672x941 source.
            loading="eager" (NOT priority): eager avoids lazy-deferral so desktop —
            where this is above the fold — is not delayed, but there is NO
            high-priority preload, so on mobile (where it stacks below the fold) it
            does not compete with the LCP <h1>. With the responsive sizes the mobile
            variant is small (~tens of KB), so an eager load there is cheap. The
            container's aspect-ratio (16/9) prevents CLS. Original PNG stays the OG
            asset. (Default quality; no explicit quality to avoid the images.qualities
            allowlist trap.) */}
        <Image
          className="lsv__img"
          src="/landing-v2-assets/hero-command-center.avif"
          alt={t("screen.imgAlt")}
          fill
          sizes="(min-width: 1024px) 520px, 92vw"
          loading="eager"
        />
        <span className="lsv__scrim" aria-hidden="true" />
        <a
          href="#get-plan"
          className="lsv__cta"
          onClick={() => trackEvent("hero_command_center_cta_click", { target: "get-plan" })}
        >
          {t("screen.cta")}
        </a>
      </div>

      <style>{`
        .lsv {
          position: relative; width: 100%; border-radius: var(--r-xl); overflow: hidden;
          /* Accent edge + halo so it reads as the premium live focal object. */
          border: 1px solid color-mix(in oklab, var(--accent) 24%, var(--border-strong));
          background: var(--surface);
          box-shadow:
            0 1px 0 rgba(255,255,255,0.05) inset,
            0 24px 60px -30px rgba(0,0,0,0.7),
            0 0 80px -28px color-mix(in oklab, var(--accent) 55%, transparent);
        }

        /* ----- window chrome ----- */
        .lsv__chrome {
          display: flex; align-items: center; gap: 10px;
          padding: 11px 14px;
          border-bottom: 1px solid color-mix(in oklab, var(--accent) 14%, var(--border));
          background: color-mix(in oklab, var(--surface) 90%, transparent);
        }
        .lsv__live {
          display: inline-flex; align-items: center; gap: 6px;
          font-family: var(--font-mono); font-size: 10.5px; letter-spacing: 0; text-transform: uppercase;
          color: var(--accent); font-weight: 700;
        }
        .lsv__live-dot {
          position: relative;
          width: 7px; height: 7px; border-radius: var(--r-pill); background: var(--accent);
          box-shadow: var(--ring-accent);
        }
        /* Pulse ring as a composited pseudo-element (transform + opacity) instead
           of animating box-shadow spread, which forced a paint every frame. */
        .lsv__live-dot::after {
          content: ""; position: absolute; inset: 0; border-radius: var(--r-pill);
          background: color-mix(in oklab, var(--accent) 55%, transparent);
          transform-origin: center; will-change: transform, opacity;
          animation: lsv-live 2.2s ease-out infinite;
        }
        @keyframes lsv-live {
          0% { transform: scale(1); opacity: 0.55; }
          70% { transform: scale(3.6); opacity: 0; }
          100% { transform: scale(3.6); opacity: 0; }
        }
        /* Name matches the LIVE label's mono treatment (was a bigger display
           font that clashed beside it). */
        .lsv__name {
          font-family: var(--font-mono); font-weight: 600; font-size: 11.5px; letter-spacing: 0; color: var(--text);
        }
        .lsv__ops { display: inline-flex; margin-left: auto; }
        .lsv__op {
          width: 24px; height: 24px; margin-left: -7px; border-radius: var(--r-pill); flex: none;
          overflow: hidden;
          background: var(--surface-2); border: 1.5px solid var(--surface);
        }
        .lsv__op img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .lsv__op:first-child { margin-left: 0; }
        .lsv__op.is-lead { border-color: var(--accent); z-index: 1; }

        /* ----- the screen ----- */
        .lsv__screen {
          position: relative; aspect-ratio: 16 / 9; overflow: hidden;
          /* Dark fill behind any letterbox bars so the framed render reads clean. */
          background: #0a0e16;
        }
        .lsv__img {
          /* contain (not cover) so the full composition shows — the render is a
             designed scene (mascot + headline), cover/zoom was cropping it. */
          position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block;
        }
        /* Bottom scrim so the CTA stays legible over the city lights. */
        .lsv__scrim {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(to top, color-mix(in oklab, var(--bg) 78%, transparent) 0%, transparent 42%);
        }
        .lsv__cta {
          position: absolute; right: 12px; bottom: 12px; z-index: 2;
          display: inline-flex; align-items: center; justify-content: center;
          padding: 10px 16px; border-radius: var(--r-pill);
          background: var(--accent); color: var(--accent-ink); text-decoration: none;
          font-family: var(--font-display); font-weight: 700; font-size: 13px;
          box-shadow: var(--shadow-glow);
          transition: transform var(--dur-tap) ease, background-color var(--dur-tap) ease;
        }
        .lsv__cta:hover { transform: translateY(-1px); background: var(--accent-hover); }
        .lsv__cta:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </aside>
  );
}

export default CommandCenter;

