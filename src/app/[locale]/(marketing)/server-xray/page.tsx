import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { COOKIE_CURRENCY, isTier1Currency, LOCALE_META } from "@/i18n/config";
import { resolveAddon } from "@/lib/resolve-price";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
} from "@/lib/seo-meta";
import { localizedPath } from "@/lib/member-navigation";
import { getGuarantee, GUARANTEE_PARAMS } from "@/lib/service-guarantees";
import {
  XRAY_MONTHLY_CAP,
  XRAY_SLA_DAYS,
  XRAY_SLUG,
  slotCopy,
} from "@/lib/xray-slots";
import { xraySlotStatus } from "@/lib/xray-slots-db";
import { XrayCta } from "./XrayCta";

// /server-xray — dedicated surface for the Server X-Ray.
//
// Its own URL rather than a catalogue slug because this is the product the
// 60-90 day test is stated on: it goes in the Tebex email and the Discord pin,
// and both of those outlive any rename of the service catalogue.
// /services/server-audit 301s here (legacy-redirects.ts); it 404'd before.
//
// COPY (2026-08-09): from the external audit's drafts, passed through
// COPY-RULES.md. Two of the audit's proposals were rejected on the way in:
// the credit remedies ("next month of Elite on us", "fee 100% creditable")
// have no mechanism in the code and violate the no-money-remedies rule, so
// the guarantee rendered here stays the localized work-remedy term. Facts are
// stated from their single sources: deliverables and requirements mirror
// service-details.ts "server-audit", the slot count comes from the database,
// and the deadline interpolates XRAY_SLA_DAYS everywhere it appears.

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "Server X-Ray";
// Numbers interpolated, never handwritten: the deadline and the cap are the
// two facts the code measures, so the description cannot drift from them.
const DESCRIPTION =
  `The team behind Quasar Store reads your FiveM server by hand and returns ` +
  `a prioritized fix list in your ticket within ${XRAY_SLA_DAYS} days. ` +
  `${XRAY_MONTHLY_CAP} a month, done by hand.`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/server-xray"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/server-xray"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function ServerXrayPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const slots = await xraySlotStatus();

  // Price from the seam, never a literal (offer-lead plan, Phase 1.1). Same
  // derivation as the PDP: DB amount localized through resolveAddon, so this
  // page, /store/server-audit and the charge always agree. An Offer Lead that
  // hides its price is not an Offer Lead — this was the page's one defect.
  const product = await db.product.findUnique({ where: { slug: XRAY_SLUG } });
  const cookieCurrency = (await cookies()).get(COOKIE_CURRENCY)?.value?.toUpperCase();
  const currency = cookieCurrency && isTier1Currency(cookieCurrency) ? cookieCurrency : "USD";
  const price =
    product && product.isActive ? resolveAddon(product.price, currency).formatted : null;

  const guarantee = getGuarantee(XRAY_SLUG);
  const t = await getTranslations();
  const tSlots = await getTranslations("xraySlots");
  const guaranteeText = guarantee?.guaranteeKey
    ? t(guarantee.guaranteeKey, GUARANTEE_PARAMS)
    : null;

  // "opens again on" date for the sold-out state, from the same UTC window the
  // cap is measured in.
  const opensDate = slots.opensAt
    ? new Date(slots.opensAt).toLocaleDateString(LOCALE_META[locale].intlLocale, {
        month: "long",
        day: "numeric",
      })
    : null;
  const capacityCopy = slotCopy(slots, (key, values) =>
    key === "open"
      ? tSlots("open", { cap: values.cap, remaining: values.remaining })
      : tSlots("full", { cap: values.cap, opensAt: opensDate ?? "" }),
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="font-display text-3xl font-bold text-foreground">{TITLE}</h1>

      {/* Hero: what it is, who it is for. Offer lead, mechanism first. */}
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        The team behind Quasar Store reads your server by hand and tells you, in
        writing, what to fix first and why. Built for owners with a live server
        or an active project who are done guessing which script is fighting
        which.
      </p>

      {/* Real: capacity, from the database. slotCopy states the reason-why in
          the same breath as the number, which is the only version of scarcity
          that survives a sceptical reader. */}
      <p className="mt-6 text-[13px] text-muted-foreground">{capacityCopy}</p>

      {/* Real: the same localized work-remedy term the PDP and the service
          cards render. No money remedies, cash or credit (COPY-RULES Rule 3). */}
      {guaranteeText && (
        <p className="mt-4 text-[13px] leading-snug text-muted-foreground">
          {guaranteeText}
        </p>
      )}

      {/* Deliverables: mirrors service-details.ts "server-audit". Saying what
          it does NOT include is part of the offer, not a disclaimer. */}
      <p className="mt-8 text-[15px] leading-relaxed text-muted-foreground">
        You get three things in your private ticket: a review of your server
        across performance, resource layout, config and security; a prioritized
        written action plan of what to fix first and why; and rough effort
        estimates so you can decide what to tackle. The X-Ray does not include
        the fixes themselves. Those are booked separately as Optimization, Dev
        Time, or a Build, and the plan tells you which one fits each item.
      </p>

      {/* Requirements. Load-bearing: the delivery clock starts when these
          arrive, so the page has to ask for them plainly. */}
      <p className="mt-6 text-[15px] leading-relaxed text-muted-foreground">
        To start, we need three things from you: server access (game panel or
        txAdmin), your resource list, and what is worrying you most. Sending
        them takes 20 to 30 minutes. The {XRAY_SLA_DAYS}-day clock starts when
        we have them, because before that there is nothing to audit.
      </p>

      {/* Price, from the seam. Rendered in both slot states: a full month
          changes availability, not what the product costs. */}
      {price && (
        <p className="mt-8 font-display text-2xl font-bold tabular-nums text-foreground">
          {price}
          <span className="ml-2 text-[13px] font-normal text-muted-foreground">
            One-time payment
          </span>
        </p>
      )}

      {/* CTA: one primary, one secondary text link (COPY-RULES Rule 4). The
          sold-out state states the reopen date instead of showing a buy
          button; checkout itself is closed by the cap, this page just says so
          honestly. No waitlist promise: no waitlist mechanism exists. */}
      {!slots.full && (
        <XrayCta
          href={localizedPath(locale, `/store/${XRAY_SLUG}`)}
          remaining={slots.remaining}
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-accent px-6 py-3 text-[13px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Get my Server X-Ray
        </XrayCta>
      )}

      <p className="mt-4 text-[13px] text-muted-foreground">
        Nothing set up yet?{" "}
        <Link
          href={localizedPath(locale, "/checkup")}
          className="font-medium text-foreground underline underline-offset-2 hover:text-accent"
        >
          Run the free Server Checkup first.
        </Link>
      </p>
    </main>
  );
}

