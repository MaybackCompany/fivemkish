"use client";
/* ===== Hero, outcome-led, pain-aware, Designjoy-clear =====
   Two columns on desktop: left is the promise, pain, proof, and two CTAs;
   right is the Server Launch Command Center mockup that makes the product
   tangible (diagnosis and progress, not decoration). */
import { useTranslations } from "next-intl";
import { Icon } from "./icons";
import PlugConnectedIcon from "@/components/ui/plug-connected-icon";
import { trackEvent } from "@/lib/analytics";
import { CommandCenter } from "./CommandCenter";
import { CalBookButton } from "@/components/CalEmbed";
import { InlineAction } from "./InlineAction";
import { TESTIMONIAL_RATING, TESTIMONIAL_REVIEW_COUNT, HERO_TESTIMONIAL, TESTIMONIALS } from "@/data/testimonials";

/* Real member avatars for the social-proof stack (same Quasar R2 CDN the
   testimonials use). Four faces, overlapping, so the 4.9 rating reads as real
   people, not a bare number. */
const HERO_AVATARS = [
  HERO_TESTIMONIAL.avatar,
  ...TESTIMONIALS.slice(0, 3).map((t) => t.avatar),
];

/* Framework logos, tile-less, transparent, theme-aware (black marks in
   light mode, white in dark). Sized per-logo so they read evenly. */
function HeroFrameworks() {
  const t = useTranslations("hero");
  return (
    <div className="hero-frameworks">
      <span className="hero-frameworks__lead">
        <PlugConnectedIcon size={13} color="var(--accent)" />
        {t("worksAcross")}
      </span>
      <div className="fwk-row">
        {/* eslint-disable @next/next/no-img-element */}
        <img className="fwk fwk--qbcore" src="/logos/brands/qbcore-mark.webp" alt="QBCore" />
        <img className="fwk fwk--qbox" src="/logos/brands/qbox-logo.webp" alt="Qbox" />
        <img className="fwk fwk--esx fwk--light" src="/logos/brands/esx-black.webp" alt="ESX" />
        <img className="fwk fwk--esx fwk--dark" src="/logos/brands/esx-white.webp" alt="ESX" />
        <img className="fwk fwk--tebex fwk--light" src="/logos/brands/tebex-white.webp" alt="Tebex" />
        <img className="fwk fwk--tebex fwk--dark" src="/logos/brands/tebex-black.webp" alt="Tebex" />
        {/* eslint-enable @next/next/no-img-element */}
      </div>
    </div>
  );
}

/* 2026-07-25 declutter: the handwritten "build → grow → keep" eyebrow was
   deleted. It repeated the H1's own verbs one line above it, added a third
   eyebrow over the LCP element, and drew arrow glyphs directly above the CTA.
   The Quasar Store provenance line is now the single eyebrow. */

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section id="top" style={{ paddingTop: 112, paddingBottom: 80, overflow: "hidden" }}>
      <div className="spotlight" aria-hidden="true" />
      <div className="bg-grid" aria-hidden="true" />

      <div className="wrap">
        <div className="hero-grid">
          <div className="hero-left">
            <p className="hero-provenance">{t("provenance")}</p>
            <h1 className="hero-h1 t-display">
              {t("h1lead")}{" "}
              <span className="hero-accent">{t("h1accent")}</span>
            </h1>

            {/* Hero promise (advisory reposition, v5): the H1 now carries the
                owner OUTCOME (live and stable) instead of a verb list, so the sub
                is free to carry the ACCESS framing — operators + playbooks from
                the people who run the #1 store — and the reason it matters (you
                always know what to fix next, and you are not alone doing it).
                No income claim. It no longer enumerates the three delivery modes:
                that fork belongs to the pricing goal pills, not the hero. */}
            <p className="hero-sub">
              {t("sub")}
            </p>

            <p className="hero-enemy">{t("enemy")}</p>

            <HeroFrameworks />

            <SocialProof />

            {/* One dominant CTA (Designjoy-minimal): the free plan-finder quiz —
                low-friction, no account. Book-a-call is demoted to a text link in
                the microcopy so it stops competing with the primary while keeping
                the Enterprise/done-for-you door open. The quiz target (#get-plan)
                renders statically, but keep a short retry-scroll so an early click
                still lands cleanly. */}
            <div className="hero-cta">
              <a
                href="#get-plan"
                className="hero-primary"
                onClick={(e) => {
                  e.preventDefault();
                  trackEvent("hero_primary_cta_click", { target: "get-plan" });
                  const NAV_OFFSET = 84;
                  let tries = 0;
                  const align = (smooth: boolean) => {
                    const el = document.getElementById("get-plan");
                    if (!el) {
                      if (tries++ < 40) window.setTimeout(() => align(smooth), 100);
                      return;
                    }
                    const top = Math.max(
                      0,
                      window.scrollY + el.getBoundingClientRect().top - NAV_OFFSET,
                    );
                    window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
                  };
                  align(true);
                  window.setTimeout(() => align(false), 650);
                }}
              >
                {t("cta")}
              </a>
            </div>
            <p className="hero-micro">
              {t("microPrefix")}{" "}
              <InlineAction
                as={CalBookButton}
                onClick={() => trackEvent("hero_secondary_cta_click", { target: "book-call" })}
              >
                {t("bookCall")}
              </InlineAction>
              .
            </p>

            {/* 2026-07-25: the "Which one are you?" pills were deleted. They set
                the same ?path state the pricing goal pills already set, so the
                page forked the buyer twice, and they competed with the #get-plan
                quiz that owns the hero CTA (landing-cta-spine lock). Forking now
                happens at the quiz and again at the cards, where it decides
                something. ?path plumbing (@/lib/hero-path) is untouched — the
                quiz and PricingPaths still write and read it. */}
          </div>

          {/* Server Launch Command Center, the product, made tangible */}
          <div className="hero-right">
            <CommandCenter />
          </div>
        </div>
      </div>

      <style>{`
        .hero-grid {
          display: grid; grid-template-columns: 1fr; gap: 48px; justify-items: center;
        }
        @media (min-width: 1024px) {
          .hero-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr); align-items: start; gap: 56px; }
          .hero-grid .hero-left { align-items: flex-start; text-align: left; }
          .hero-grid .hero-left .hero-h1, .hero-grid .hero-left .hero-sub, .hero-grid .hero-left .hero-enemy { margin-left: 0; margin-right: 0; }
          .hero-grid .hero-left .hero-frameworks { justify-content: flex-start; }
          /* CTA + microcopy left-align with the proof row + headline column. */
          .hero-grid .hero-left .hero-cta { align-self: stretch; justify-content: flex-start; }
          .hero-grid .hero-left .hero-micro { align-self: flex-start; text-align: left; }
          .hero-grid .hero-left .sp { justify-content: flex-start; }
          .hero-grid .hero-right { max-width: 520px; justify-self: end; align-self: center; }
        }

        .hero-left {
          display: flex; flex-direction: column; align-items: center; text-align: center;
          max-width: 780px; width: 100%;
        }

        /* provenance eyebrow: names Quasar Store above the H1 so the ten-second
           read carries the brand. Static on purpose (no animation): it sits
           directly above the LCP h1 and must not delay or reflow it. */
        .hero-provenance {
          font-family: var(--font-mono); font-size: 11.5px; letter-spacing: 0.08em;
          text-transform: uppercase; color: var(--text-mute); margin: 0 0 14px;
        }

        /* headline */
        .hero-h1 {
          /* 2026-07-26: the stack used to start with a bare Geist, which names
             no loaded family (the geist package registers the face as
             GeistSans), so the browser skipped it and fell through to the
             variable. Same rendered result, one dead lookup fewer, and the LCP
             heading now reads the display token like every other heading. */
          font-family: var(--font-display);
          font-size: clamp(32px, 4.3vw, 54px); line-height: 1.07; letter-spacing: -0.025em;
          max-width: 22ch; margin: 0 auto;
        }
        .hero-accent {
          color: var(--accent); -webkit-text-fill-color: currentColor;
          /* Soft accent glow so the promise reads as the focal point, not just a
             color swap. Subtle (not neon), and a pure shadow so it never blurs
             the glyph edges. */
          text-shadow:
            0 0 30px color-mix(in oklab, var(--accent) 50%, transparent),
            0 0 10px color-mix(in oklab, var(--accent) 28%, transparent);
        }

        /* first-load build-in: hero content rises in sequence after the eyebrow.
           NOTE: the H1 is intentionally NOT animated — it is the LCP element and
           must paint at full opacity on the first frame (no opacity:0 / delay /
           backwards fill). The handwritten eyebrow write-on + the staggered rise
           of the surrounding lines preserve the sequenced entrance around it. */
        .hero-sub { animation: hero-rise 600ms cubic-bezier(.2,.7,.2,1) 0.28s backwards; }
        .hero-enemy { animation: hero-rise 600ms cubic-bezier(.2,.7,.2,1) 0.34s backwards; }
        .hero-frameworks { animation: hero-rise 600ms cubic-bezier(.2,.7,.2,1) 0.40s backwards; }
        .hero-cta { animation: hero-rise 600ms cubic-bezier(.2,.7,.2,1) 0.60s backwards; }
        .hero-right { animation: hero-rise 720ms cubic-bezier(.2,.7,.2,1) 0.46s backwards; }
        @keyframes hero-rise { from { opacity: 0; transform: translateY(12px); } }

        /* single description */
        .hero-sub {
          color: var(--text); font-weight: 500; font-size: clamp(15px, 1.3vw, 17px); line-height: 1.6;
          max-width: 560px; margin: 20px auto 0;
        }

        /* enemy line — names the status quo the owner already resents (freelancer
           ghosting, fighting scripts solo). Tighter + dimmer than the sub so it
           reads as the jab, not a second pitch. */
        .hero-enemy {
          color: var(--text-dim); font-style: italic; font-size: clamp(12px, 1vw, 13px); line-height: 1.5;
          max-width: 48ch; margin: 10px auto 0;
        }

        /* framework logos, tile-less, transparent, theme-aware */
        .hero-frameworks {
          display: flex; align-items: center; justify-content: center;
          flex-wrap: wrap; gap: 18px; margin-top: 18px;
        }
        .hero-frameworks__lead {
          display: inline-flex; align-items: center; gap: 6px;
          font-family: var(--font-mono); font-size: 12px; letter-spacing: 0;
          color: var(--text-mute);
        }
        .fwk-row { display: inline-flex; align-items: center; gap: 22px; flex-wrap: wrap; justify-content: center; }
        /* Full-strength so the compatibility row reads as a trust signal, not
           disabled chrome. They were sitting at 0.92 over a dim ground and read
           as greyed-out / placeholder. */
        .fwk { width: auto; display: block; object-fit: contain; opacity: 1; transition: opacity var(--dur-tap) ease; }
        .fwk--qbcore { height: 32px; filter: invert(1); }
        .fwk--qbox   { height: 26px; }
        /* ESX is a wide wordmark (583x218), not a square mark like the others,
           so an equal HEIGHT made it ~2.8x wider than its siblings. Cap height
           low + clamp width so it reads at the same visual weight. */
        .fwk--esx    { height: 16px; max-width: 56px; }
        .fwk--tebex  { height: 28px; }
        [data-theme="dark"] .fwk--qbcore { filter: none; }
        .fwk--dark { display: none; }
        [data-theme="dark"] .fwk--light { display: none; }
        [data-theme="dark"] .fwk--dark { display: block; }

        /* CTA row: quiz is primary (glossy accent pill), audit a ghost pill for
           owners who are already live. Microcopy belongs to the primary only. */
        .hero-cta { display: flex; gap: 14px; margin-top: 22px; flex-wrap: wrap; align-items: center; justify-content: center; }
        .hero-primary {
          display: inline-flex; align-items: center; justify-content: center; gap: 11px;
          width: 100%; max-width: 320px; min-width: min(280px, 100%);
          background: linear-gradient(180deg, color-mix(in oklab, var(--accent) 86%, white), var(--accent));
          color: var(--accent-ink);
          font-family: var(--font-display); font-weight: 700; font-size: 16px;
          padding: 14px 32px; border-radius: var(--r-pill); text-decoration: none;
          box-shadow: 0 1px 0 rgba(255,255,255,0.28) inset,
                      0 12px 30px -10px color-mix(in oklab, var(--accent) 80%, transparent);
          transition: transform var(--dur-tap) ease, box-shadow var(--dur-tap) ease;
        }
        .hero-primary:hover {
          transform: translateY(-1px);
          box-shadow: 0 1px 0 rgba(255,255,255,0.32) inset,
                      0 18px 36px -10px color-mix(in oklab, var(--accent) 85%, transparent);
        }

        .hero-micro { margin: 12px 0 0; font-size: 12px; color: var(--text-dim); font-family: var(--font-mono); letter-spacing: 0; }

        /* Operational proof surfaced into the hero (distinct from the brand-scale
           ProofStrip below): fast fixes + real perf, the two outcomes buyers feel. */
        .hero-proof { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; justify-content: center; }
        .hero-proof__chip {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 5px 12px 5px 10px; border-radius: var(--r-pill);
          border: 1px solid var(--border-strong);
          background: color-mix(in oklab, var(--surface) 70%, transparent);
          font-family: var(--font-mono); font-size: 11.5px; letter-spacing: 0; color: var(--text-mute);
        }
        /* Per-chip lucide glyph: each proof reads as a distinct signal (sold /
           awards / speed) the eye can grab in one pass, not three identical
           bullet dots. Accent-tinted, capped small so the number stays the hero. */
        .hero-proof__chip svg {
          width: 14px; height: 14px; flex: none; color: var(--accent);
          stroke-width: 2;
        }

        /* showcase card, centered, constrained */
        .hero-right { position: relative; width: 100%; max-width: 720px; justify-self: center; }

        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </section>);

}

/* ----- Social proof: verifiable rating + review count + coaching languages.
   No placeholder avatars, fake-looking signals discount the real ones. ----- */
function SocialProof() {
  const t = useTranslations("hero");
  return (
    <div className="sp">
      <div className="sp__row">
        <span className="sp__avs" aria-hidden="true">
          {HERO_AVATARS.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} className="sp__av" src={src} alt="" width={26} height={26} loading="lazy" decoding="async" />
          ))}
        </span>
        <div
          className="sp__stars"
          aria-label={t("ratingAria", { rating: TESTIMONIAL_RATING, count: TESTIMONIAL_REVIEW_COUNT })}
        >
          {[1, 2, 3, 4, 5].map((s) => <Icon.Star key={s} />)}
          <span className="sp__rating">{TESTIMONIAL_RATING}</span>
          <span className="sp__count">{t("reviewsCount", { count: TESTIMONIAL_REVIEW_COUNT })}</span>
        </div>
      </div>

      <style>{`
        .sp { display: flex; justify-content: center; margin-top: 18px; animation: hero-rise 600ms cubic-bezier(.2,.7,.2,1) 0.52s backwards; }
        /* motion-for-everyone: reduced-motion suppression removed */
        .sp__row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
        .sp__avs { display: inline-flex; }
        .sp__av {
          width: 26px; height: 26px; border-radius: var(--r-pill); object-fit: cover; flex: none;
          margin-left: -8px; border: 2px solid var(--bg); background: var(--surface-2);
        }
        .sp__av:first-child { margin-left: 0; }
        .sp__stars { display: flex; align-items: center; gap: 2px; color: var(--star); }
        .sp__rating { font-family: var(--font-display); font-weight: 700; font-size: 13px; color: var(--text); margin-left: 6px; }
        .sp__count { font-size: 12px; color: var(--text-mute); margin-left: 4px; }
        .sp__dot { width: 3px; height: 3px; border-radius: var(--r-pill); background: var(--text-dim); }
        .sp__flags { display: inline-flex; align-items: center; gap: 4px; }
        .sp__flags .flag-ic { width: 17px; height: 12px; }
        @media (max-width: 480px) { .sp__dot { display: none; } }
      `}</style>
    </div>);

}

export default Hero;

