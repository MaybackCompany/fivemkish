"use client";
/* eslint-disable @next/next/no-img-element */
/* ===== Wall of love, real customer testimonials ===== */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import {
  HERO_TESTIMONIAL,
  TESTIMONIALS,
  TESTIMONIAL_RATING,
  TESTIMONIAL_REVIEW_COUNT,
  type Testimonial,
} from "@/data/testimonials";

const STAR_COLOR = "var(--star)";
const row1 = TESTIMONIALS.slice(0, 6);
const row2 = TESTIMONIALS.slice(6);

function Stars({ size = 12 }: { size?: number }) {
  return (
    <span className="flex gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={STAR_COLOR}>
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </span>
  );
}

function TestimonialCard({ t }: { t: Testimonial }) {
  const tt = useTranslations("testimonials");
  return (
    <article className="tm-card w-[82vw] sm:w-[320px] shrink-0 rounded-2xl border border-border bg-foreground/[0.04] p-5 backdrop-blur-xl">
      <div role="img" aria-label={tt("ratedFiveOutOfFive")}>
        <Stars size={12} />
      </div>
      <p className="mb-4 mt-2 text-[13.5px] leading-relaxed text-foreground/90">
        &ldquo;{t.quote}&rdquo;
      </p>
      <div className="flex items-center gap-3">
        <img
          src={t.avatar}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          decoding="async"
          className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
        />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-foreground">{t.name}</p>
          <p className="truncate text-[11px] text-foreground/75">{t.role}</p>
        </div>
      </div>
    </article>
  );
}

function HeroCard({ t }: { t: Testimonial }) {
  return (
    <article className="relative mx-auto max-w-3xl overflow-hidden rounded-3xl border border-accent/30 bg-foreground/[0.04] p-6 backdrop-blur-xl sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-24 w-64 -translate-x-1/2 bg-accent/15 blur-[60px]"
      />
      {/* PR-1 2026-07-24: Google mark removed (no verified Google profile on
          record; reviews are member reviews, see /company-information). */}
      <div className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full border border-border bg-foreground/10 px-2.5 py-1.5">
        <Stars size={11} />
        <span className="text-[11px] font-bold text-foreground/90">5.0</span>
      </div>
      <div className="relative z-10">
        {t.headline && (
          <h3 className="mb-3 text-[17px] font-semibold text-foreground sm:text-[19px]">
            {t.headline}
          </h3>
        )}
        <blockquote className="mb-6 text-[16px] leading-relaxed text-foreground sm:text-[18px]">
          &ldquo;{t.quote}&rdquo;
        </blockquote>
        <div className="flex items-center gap-3.5">
          <img
            src={t.avatar}
            alt=""
            width={48}
            height={48}
            loading="lazy"
            decoding="async"
            className="h-12 w-12 shrink-0 rounded-full border border-border object-cover"
          />
          <div>
            <p className="font-semibold text-foreground">{t.name}</p>
            <p className="text-[13px] text-foreground/75">{t.role}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function MarqueeRow({
  items,
  direction,
  label,
}: {
  items: Testimonial[];
  direction: "left" | "right";
  label: string;
}) {
  const loop = [...items, ...items, ...items];
  return (
    <div className="flex overflow-hidden" role="group" aria-label={label}>
      <div className={`tm-marquee flex w-max gap-4 ${direction === "left" ? "tm-left" : "tm-right"}`}>
        {loop.map((t, i) => (
          <TestimonialCard key={`${label}-${i}`} t={t} />
        ))}
      </div>
    </div>
  );
}

export default function Testimonials() {
  const t = useTranslations("testimonials");
  const sectionRef = useRef<HTMLElement | null>(null);

  // Pause marquee animations while the section is off-screen.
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

  // Schema note (H2, 2026-07-12): the Product node that used to be emitted here
  // was deleted. Its AggregateRating + Review payload was already stripped
  // (unverifiable ratingCount + wrong entity in review bodies), which left only
  // a second Product at the same @id as LandingPage's Product with a DIFFERENT
  // description — a pure @id collision. LandingPage owns the one Product node.

  return (
    <section
      id="proof"
      ref={sectionRef}
      aria-labelledby="proof-heading"
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 900px", isolation: "isolate" }}
      className="relative overflow-hidden py-20 sm:py-28"
    >
      {/* Header */}
      {/* .section-head, not a bespoke wrapper (2026-07-26): this header used its
          own max-width and centering, so its eyebrow never picked up the pill
          treatment every other section gets and its title sat on a different
          top margin. Same classes as SectionIntro now, so the whole landing
          shares one header rhythm. */}
      <div className="section-head reveal px-6">
        <span className="t-eyebrow"><span className="dot" /> {t("eyebrow")}</span>
        <h2 id="proof-heading" className="t-h1 section-head__title">
          {t("heading")}
        </h2>
        <p className="mt-2 text-foreground/75">
          {t("subheading", { rating: TESTIMONIAL_RATING, count: TESTIMONIAL_REVIEW_COUNT })}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-[13px]">
          <span className="rounded-full border border-border bg-foreground/[0.05] px-3 py-1.5 font-medium text-foreground/80">
            {t("verifiedReviewsBadge", { count: TESTIMONIAL_REVIEW_COUNT })}
          </span>
          <span className="flex items-center gap-2 rounded-full border border-border bg-foreground/[0.08] px-3 py-1.5 font-bold">
            <Stars size={12} />
            <span className="text-foreground/90">{TESTIMONIAL_RATING}</span>
          </span>
        </div>
      </div>

      {/* Hero testimonial */}
      <div className="mx-auto mb-12 max-w-3xl px-6">
        <HeroCard t={HERO_TESTIMONIAL} />
      </div>

      {/* Two marquee rows */}
      <div className="relative w-full space-y-4 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background to-transparent sm:w-24"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background to-transparent sm:w-24"
        />
        <MarqueeRow items={row1} direction="left" label={t("row1Label")} />
        <MarqueeRow items={row2} direction="right" label={t("row2Label")} />
      </div>

      {/* CTA */}
      <div className="mx-auto mt-14 max-w-2xl px-6 text-center">
        <p className="mb-4 text-[13px] text-foreground/75">
          {t("ctaText")}
        </p>
        <a
          href="#get-plan"
          className="inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-semibold text-accent-foreground transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("ctaButton")}
        </a>
      </div>

      <style>{`
        @keyframes qa-marq-left { from { transform: translateX(0); } to { transform: translateX(-33.333%); } }
        @keyframes qa-marq-right { from { transform: translateX(-33.333%); } to { transform: translateX(0); } }
        .tm-marquee { animation-timing-function: linear; animation-iteration-count: infinite; }
        .tm-left { animation-name: qa-marq-left; animation-duration: 48s; }
        .tm-right { animation-name: qa-marq-right; animation-duration: 54s; }
        /* Pause while off-screen; toggled by IntersectionObserver above */
        .tm-marquee { animation-play-state: paused; }
        /* motion-for-everyone: was gated on no-preference, now unconditional */
        .in-view .tm-marquee { animation-play-state: running; }
        .tm-marquee:hover { animation-play-state: paused !important; }
        .tm-card { transition: transform var(--dur-ui) ease, border-color var(--dur-ui) ease; }
        .tm-card:hover { transform: translateY(-2px); border-color: var(--border-strong, rgba(255,255,255,0.2)); }
        /* motion-for-everyone: reduced-motion suppression removed */
      `}</style>
    </section>
  );
}

