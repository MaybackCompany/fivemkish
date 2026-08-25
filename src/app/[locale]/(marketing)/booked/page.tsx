import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, MessageCircle, LayoutDashboard, ArrowRight } from "@/components/icons";
import { normalizeLocale } from "@/lib/seo-meta";
import { localizedPath } from "@/lib/member-navigation";
import { DISCORD_INVITE_URL } from "@/lib/brand";
import { OperationalPageShell } from "../_operational/OperationalPageShell";
import styles from "../_operational/operational-pages.module.css";
import { firstForwardedParam } from "./booked-params";

// Post-booking confirmation. Cal.com redirects the booker's browser here after
// they book on kishi/fivemaudit (Advanced -> On booking -> redirect to custom
// URL). The owner notification comes from the /api/webhooks/cal webhook, not
// this page — this is pure confirmation UX. Renders cleanly with no query
// params; personalizes when Cal forwards them.

const DISCORD_INVITE = DISCORD_INVITE_URL;

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const TITLE = "You're booked";
const DESCRIPTION = "Your call with the FiveM Coach team is confirmed.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    // Transactional confirmation surface — never index it.
    robots: { index: false, follow: false },
  };
}

export default async function BookedPage({ params, searchParams }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const sp = await searchParams;

  // Cal's parameter names vary by setup; accept the common ones, ignore the rest.
  const name = firstForwardedParam(sp.name ?? sp.attendeeName ?? sp.invitee);
  const eventType = firstForwardedParam(sp.eventType ?? sp.event ?? sp.title ?? sp.type);

  return (
    <OperationalPageShell>
      <main id="main-content" className={`${styles.page} ${styles.confirmationPage}`}>
        <section className={styles.confirmationCard} aria-labelledby="booked-title">
          <div className={styles.confirmationIcon} aria-hidden="true">
            <CheckCircle2 />
          </div>
          <p className={styles.eyebrow}>Booking confirmed</p>
          <h1 id="booked-title" className={styles.title}>
            {name ? (
              <>You&apos;re <span className={styles.highlight}>booked</span>, {name}.</>
            ) : (
              <>You&apos;re <span className={styles.highlight}>booked</span>.</>
            )}
          </h1>
          <p className={styles.lede}>
            {eventType ? `Your ${eventType} is on the calendar. ` : "You're on the calendar. "}
            Check your email for the invite and the meeting link.
          </p>

          <div className={styles.steps} aria-label="Before your call">
            <div className={styles.step}>
              <span className={styles.stepIcon} aria-hidden="true"><MessageCircle /></span>
              <p>
                <strong>Join the Discord</strong> so the team can reach you and answer questions between calls.
              </p>
            </div>
            <div className={styles.step}>
              <span className={styles.stepIcon} aria-hidden="true"><ArrowRight /></span>
              <p>
                <strong>Come ready.</strong> Have your server details and what you&apos;re stuck on to hand so we move fast on the call.
              </p>
            </div>
          </div>

          <div className={styles.actions}>
            <a
              href={DISCORD_INVITE}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.primaryButton}
            >
              <MessageCircle aria-hidden="true" />
              Join the Discord
            </a>
            <Link href={localizedPath(locale, "/dashboard")} className={styles.secondaryButton}>
              <LayoutDashboard aria-hidden="true" />
              See your dashboard
            </Link>
          </div>
        </section>
      </main>
    </OperationalPageShell>
  );
}
