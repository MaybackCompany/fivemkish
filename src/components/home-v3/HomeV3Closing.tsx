import Link from "next/link";
import type { HomeV3Availability } from "./types";
import { XrayOfferCta } from "./XrayOfferCta";

export function HomeV3Closing({
  headline,
  body,
  primary,
  fullNextStep,
  availability,
}: {
  headline: string;
  body: string;
  primary: string;
  fullNextStep: string;
  availability: HomeV3Availability;
}) {
  const showCapacity = availability.slotStatus.full || availability.slotStatus.remaining <= 3;
  return (
    <section className="bg-foreground px-4 py-16 text-background md:px-8 md:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="font-display text-3xl font-semibold tracking-tight md:text-5xl">{headline}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 opacity-75 md:text-base">{body}</p>
        <div className="mt-8 flex flex-col items-center gap-4">
          {availability.slotStatus.full ? (
            <Link
              href={availability.checkupHref}
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-background px-7 text-sm font-semibold text-foreground"
            >
              {fullNextStep}
            </Link>
          ) : (
            <XrayOfferCta
              href={availability.checkoutHref}
              label={primary}
              remaining={availability.slotStatus.remaining}
              source="home-v3-closing"
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-background px-7 text-sm font-semibold text-foreground transition-opacity hover:opacity-90"
            />
          )}
          {showCapacity && (
            <p className="max-w-2xl text-xs leading-5 opacity-65">{availability.capacityCopy}</p>
          )}
        </div>
      </div>
    </section>
  );
}

