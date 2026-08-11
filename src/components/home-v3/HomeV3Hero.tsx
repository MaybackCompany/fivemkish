import Link from "next/link";
import type { HomeV3Availability } from "./types";
import { XrayOfferCta } from "./XrayOfferCta";

interface HomeV3HeroProps {
  headline: string;
  subhead: string;
  primary: string;
  micro: string;
  secondaryPrefix: string;
  secondaryAction: string;
  fullNextStep: string;
  availability: HomeV3Availability;
}

export function HomeV3Hero({
  headline,
  subhead,
  primary,
  micro,
  secondaryPrefix,
  secondaryAction,
  fullNextStep,
  availability,
}: HomeV3HeroProps) {
  const { slotStatus } = availability;
  return (
    <section className="px-4 pb-14 pt-20 md:px-8 md:pb-20 md:pt-28">
      <div className="mx-auto max-w-4xl text-center">
        <h1 className="hero-h1 font-display text-4xl font-semibold tracking-[-0.035em] text-foreground md:text-6xl md:leading-[1.04]">
          {headline}
        </h1>
        <p className="hero-sub mx-auto mt-6 max-w-3xl text-base leading-7 text-muted-foreground md:text-lg">
          {subhead}
        </p>
        <div className="mt-8 flex flex-col items-center">
          {slotStatus.full ? (
            <>
              <p className="max-w-2xl text-sm leading-6 text-foreground">
                {availability.capacityCopy}
              </p>
              <Link
                href={availability.checkupHref}
                className="mt-4 text-sm font-semibold text-foreground underline decoration-border underline-offset-4 hover:text-accent"
              >
                {fullNextStep}
              </Link>
            </>
          ) : (
            <>
              <XrayOfferCta
                href={availability.checkoutHref}
                label={primary}
                remaining={slotStatus.remaining}
                source="home-v3-hero"
                className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-7 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <p className="mt-3 text-xs text-muted-foreground">{micro}</p>
            </>
          )}
          {!slotStatus.full && (
            <p className="mt-5 text-sm text-muted-foreground">
              {secondaryPrefix}{" "}
              <Link
                href={availability.checkupHref}
                className="font-medium text-foreground underline decoration-border underline-offset-4 hover:text-accent"
              >
                {secondaryAction}
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

