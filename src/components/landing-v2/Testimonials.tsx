"use client";
/* eslint-disable @next/next/no-img-element */
/* ===== Wall of love, real customer testimonials ===== */
import { useTranslations } from "next-intl";
import {
  PUBLISHED_STATIC_TESTIMONIALS,
  type Testimonial,
} from "@/data/testimonials";

const FEATURED_STORIES = PUBLISHED_STATIC_TESTIMONIALS.slice(0, 6);
const HERO_STORY = PUBLISHED_STATIC_TESTIMONIALS[0];

function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <article className="tm-card rounded-2xl border border-border bg-foreground/[0.04] p-5">
      <p className="mb-5 text-[14px] leading-relaxed text-foreground/90">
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
    <article className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-accent/30 bg-foreground/[0.04] p-6 sm:p-8">
      <div>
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

export default function Testimonials() {
  const t = useTranslations("testimonials");

  // Schema note (H2, 2026-07-12): the Product node that used to be emitted here
  // was deleted. Its AggregateRating + Review payload was already stripped
  // (unverifiable ratingCount + wrong entity in review bodies), which left only
  // a second Product at the same @id as LandingPage's Product with a DIFFERENT
  // description — a pure @id collision. LandingPage owns the one Product node.

  return (
    <section
      id="proof"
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
          {t("subheading")}
        </p>
      </div>

      {/* Hero testimonial */}
      <div className="mx-auto mb-12 max-w-3xl px-6">
        {HERO_STORY ? (
          <HeroCard t={HERO_STORY} />
        ) : (
          <article className="mx-auto max-w-3xl rounded-3xl border border-accent/30 bg-foreground/[0.04] p-6 sm:p-8" data-proof-state="withheld">
            <h3 className="mb-3 text-[17px] font-semibold text-foreground sm:text-[19px]">Evidence policy</h3>
            <p className="text-[16px] leading-relaxed text-foreground sm:text-[18px]">Static customer quotes remain withheld until exact wording, source provenance, and display consent resolve to a retained evidence artifact.</p>
          </article>
        )}
      </div>

      {/* A single semantic copy of each selected story. The previous marquee
          rendered every quote three times, which cluttered the page and made
          crawler/assistive output repeat the same evidence. */}
      <div className="mx-auto grid max-w-[1120px] gap-4 px-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURED_STORIES.map((story) => (
          <TestimonialCard key={`${story.name}-${story.quote}`} t={story} />
        ))}
      </div>

      {/* CTA */}
      <div className="mx-auto mt-14 max-w-2xl px-6 text-center">
        <p className="mb-4 text-[13px] text-foreground/75">
          {t("ctaText")}
        </p>
        <a
          href="#pricing"
          className="inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-semibold text-accent-foreground transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("ctaButton")}
        </a>
      </div>

      <style>{`
        .tm-card { transition: transform var(--dur-ui) ease, border-color var(--dur-ui) ease; }
        .tm-card:hover { transform: translateY(-2px); border-color: var(--border-strong, rgba(255,255,255,0.2)); }
        @media (prefers-reduced-motion: reduce) {
          .tm-card { transition: none; }
          .tm-card:hover { transform: none; }
        }
      `}</style>
    </section>
  );
}
