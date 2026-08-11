import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, MessageCircle, LayoutDashboard, ArrowRight } from "lucide-react";
import { normalizeLocale } from "@/lib/seo-meta";
import { localizedPath } from "@/lib/member-navigation";
import { DISCORD_INVITE_URL } from "@/lib/brand";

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

/** One forwarded query value -> a clean, length-capped display string. */
function firstParam(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  const trimmed = s?.trim();
  return trimmed ? trimmed.slice(0, 60) : null;
}

export default async function BookedPage({ params, searchParams }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const sp = await searchParams;

  // Cal's parameter names vary by setup; accept the common ones, ignore the rest.
  const name = firstParam(sp.name ?? sp.attendeeName ?? sp.invitee);
  const eventType = firstParam(sp.eventType ?? sp.event ?? sp.title ?? sp.type);

  return (
    <main id="main-content" className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <section className="w-full max-w-lg rounded-[var(--r-card,1rem)] border border-border bg-card p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--success-tint)] ring-1 ring-[var(--success)]/30">
          <CheckCircle2 className="h-7 w-7 text-[var(--success)]" aria-hidden="true" />
        </div>

        <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-foreground sm:text-4xl">
          {name ? `You're booked, ${name}.` : "You're booked."}
        </h1>

        <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          {eventType
            ? `Your ${eventType} is on the calendar. `
            : "You're on the calendar. "}
          Check your email for the invite and the meeting link.
        </p>

        <div className="mt-8 space-y-3 text-left">
          <div className="flex gap-3 rounded-[var(--r-ctl)] border border-border bg-muted/40 p-4">
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Join the Discord</span> so the team can
              reach you and answer questions between calls.
            </p>
          </div>
          <div className="flex gap-3 rounded-[var(--r-ctl)] border border-border bg-muted/40 p-4">
            <ArrowRight className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">Come ready.</span> Have your server
              details and what you're stuck on to hand so we move fast on the call.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Join the Discord
          </a>
          <Link
            href={localizedPath(locale, "/dashboard")}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-ctl)] border border-border px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            See your dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}

