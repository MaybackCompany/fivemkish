import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, ClipboardCheck, ScanSearch, ShieldCheck } from "@/components/icons";
import { db } from "@/lib/db";
import { COOKIE_CURRENCY, isTier1Currency, LOCALE_META } from "@/i18n/config";
import { resolveAddon } from "@/lib/resolve-price";
import {
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
  publicPageRobots,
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
import styles from "../Diagnostics.module.css";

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
  `The FiveMCoach team reads your FiveM server by hand and returns ` +
  `a prioritized fix list in your ticket within ${XRAY_SLA_DAYS} days. ` +
  `${XRAY_MONTHLY_CAP} a month, done by hand.`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/server-xray"),
    robots: publicPageRobots(locale, "/server-xray"),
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

  // Local marketing QA runs without a database. Keep the explanatory public
  // surface available, but do not imply availability or invent a checkout
  // price when the live capacity and product record cannot be read.
  const hasDatabase = Boolean(process.env.DATABASE_URL);
  const slots = hasDatabase ? await xraySlotStatus() : null;

  // Price from the seam, never a literal (offer-lead plan, Phase 1.1). Same
  // derivation as the PDP: DB amount localized through resolveAddon, so this
  // page, /store/server-audit and the charge always agree. An Offer Lead that
  // hides its price is not an Offer Lead — this was the page's one defect.
  const product = hasDatabase
    ? await db.product.findUnique({ where: { slug: XRAY_SLUG } })
    : null;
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
  const opensDate = slots?.opensAt
    ? new Date(slots.opensAt).toLocaleDateString(LOCALE_META[locale].intlLocale, {
        month: "long",
        day: "numeric",
      })
    : null;
  const capacityCopy = slots
    ? slotCopy(slots, (key, values) =>
        key === "open"
          ? tSlots("open", { cap: values.cap, remaining: values.remaining })
          : tSlots("full", { cap: values.cap, opensAt: opensDate ?? "" }),
      )
    : "Availability is confirmed when checkout opens.";

  return (
    <div className={styles.page}>
      <main id="main-content" className={styles.main}>
        <section className={styles.hero}>
          <div className={`${styles.container} ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Manual server diagnostic</p>
              <h1 className={styles.heroTitle}>Server <span className={styles.highlight}>X-Ray</span></h1>
              <p className={styles.lede}>
                The FiveMCoach team reads your server by hand and tells you, in writing,
                what to fix first and why. Built for owners with a live server or an active project
                who are done guessing which script is fighting which.
              </p>
              <div className={styles.heroNote} aria-label="Server X-Ray delivery details">
                <span><CheckCircle2 aria-hidden="true" /> Reviewed by hand</span>
                <span><CheckCircle2 aria-hidden="true" /> Private ticket</span>
                <span><CheckCircle2 aria-hidden="true" /> Within {XRAY_SLA_DAYS} days</span>
              </div>
            </div>

            <aside className={styles.panel} aria-label="Server X-Ray process and availability">
              <div className={styles.panelHeader}>
                <span className={styles.panelLabel}>Inspection path</span>
                <span className={styles.statusDot} aria-hidden="true" />
              </div>
              <ol className={styles.signalList}>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>01</span>
                  <span><strong>You send access and context</strong><span>Game panel or txAdmin, resource list, and your main concern.</span></span>
                </li>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>02</span>
                  <span><strong>The team reads the stack</strong><span>Performance, resource layout, config, and security are reviewed.</span></span>
                </li>
                <li className={styles.signalItem}>
                  <span className={styles.signalNumber}>03</span>
                  <span><strong>Your fix order lands in the ticket</strong><span>Priorities, reasons, and rough effort estimates in writing.</span></span>
                </li>
              </ol>
              <p className={styles.capacity}><ShieldCheck aria-hidden="true" />{capacityCopy}</p>
              {guaranteeText && <p className={styles.xrayPanelCopy}>{guaranteeText}</p>}
            </aside>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionIntro}>
              <p className={styles.sectionEyebrow}>Scope before checkout</p>
              <h2 className={styles.sectionTitle}>Know what the X-Ray returns and what it needs from you.</h2>
            </div>

            <div className={styles.xrayGrid}>
              <article className={styles.offerCard}>
                <span className={styles.iconTile}><ScanSearch aria-hidden="true" strokeWidth={1.5} /></span>
                <h2>What you receive</h2>
                <p>
                  You get three things in your private ticket: a review of your server across
                  performance, resource layout, config and security; a prioritized written action
                  plan of what to fix first and why; and rough effort estimates so you can decide
                  what to tackle. The X-Ray does not include the fixes themselves. Those are booked
                  separately as Optimization, Dev Time, or a Build, and the plan tells you which one
                  fits each item.
                </p>
              </article>

              <article className={styles.offerCard}>
                <span className={styles.iconTile}><ClipboardCheck aria-hidden="true" strokeWidth={1.5} /></span>
                <h2>What we need to start</h2>
                <p>
                  To start, we need three things from you: server access (game panel or txAdmin),
                  your resource list, and what is worrying you most. Sending them takes 20 to 30
                  minutes. The {XRAY_SLA_DAYS}-day clock starts when we have them, because before
                  that there is nothing to audit.
                </p>
              </article>
            </div>

            <div className={styles.pricePanel}>
              <div>
                {price ? (
                  <p className={styles.price}>{price}<span>One-time payment</span></p>
                ) : (
                  <p className={styles.sectionEyebrow}>Server X-Ray</p>
                )}
              </div>

              <div className={styles.priceActions}>
                {slots && !slots.full && (
                  <XrayCta
                    href={localizedPath(locale, `/store/${XRAY_SLUG}`)}
                    remaining={slots.remaining}
                    className={styles.primaryAction}
                  >
                    Get my Server X-Ray
                  </XrayCta>
                )}
                <p>
                  {slots ? "Nothing set up yet?" : "Need a clear starting point?"}{" "}
                  <Link href={localizedPath(locale, "/checkup")} className={styles.textLink}>
                    Run the free Server Checkup first.
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
