import "../blog/blog-design.css";

import type { Metadata } from "next";
import Link from "next/link";
import { localePathPrefix, DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from "@/i18n/config";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";
import { LeadMagnetForm } from "./LeadMagnetForm";

// Lead magnet: the FiveM Launch Checklist (spec E6 anatomy). Full value
// visible on the page; the email capture delivers the printable version +
// the weekly brief. No gated bait-and-switch.

export const dynamic = "force-static";
export const revalidate = 3600;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

interface Props {
  params: Promise<{ locale: string }>;
}

function isLocale(locale: string): locale is Locale {
  return (LOCALES as readonly string[]).includes(locale);
}

const TITLE = "The FiveM Server Launch Checklist (14-Day Countdown)";
const DESCRIPTION =
  "The 14-day FiveM server launch checklist: infrastructure freeze, content freeze, closed test, load test, staff dry run, launch event, and the hotfix window.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  // English-only: consolidate canonical + hreflang onto /en (see seo-meta.ts).
  const enUrl = `${SITE_URL}/launch-checklist`;
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/launch-checklist"),
    openGraph: { title: TITLE, description: DESCRIPTION, url: enUrl, type: "website", locale: LOCALE_META[locale].intlLocale, images: defaultOgImages(TITLE) },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

const STAGES: { day: string; title: string; items: string[] }[] = [
  {
    day: "T-14",
    title: "Infrastructure freeze",
    items: [
      "VPS provisioned near your players (4+ cores, 8GB+ RAM, NVMe)",
      "txAdmin running with scheduled restarts and backups",
      "Framework version pinned. No more core updates until after launch",
      "MariaDB + oxmysql connected, identifier columns indexed",
      "Domain, Discord, and cfx.re join link all working",
    ],
  },
  {
    day: "T-10",
    title: "Content freeze",
    items: [
      "Script stack final. Nothing new gets installed from here",
      "Every job loop tested end to end: start, work, earn, spend",
      "Streamed assets audited. Fresh-client join under two minutes",
      "Economy starting balances and prices reviewed once more",
    ],
  },
  {
    day: "T-7",
    title: "Closed test",
    items: [
      "5-10 trusted players run every core loop for a full evening",
      "Every F8 error logged with a repro note",
      "resmon screenshot at idle and under load. Fix anything above 0.5ms idle",
      "Bug list triaged: launch blockers vs post-launch fixes",
    ],
  },
  {
    day: "T-3",
    title: "Load test + backups",
    items: [
      "Stress night with as many players as you can gather",
      "Database backup verified by actually restoring it once",
      "Slow-query log clean: nothing over 50ms on hot paths",
      "Anti-cheat and permissions sanity pass (admin menus locked down)",
    ],
  },
  {
    day: "T-1",
    title: "Staff dry run",
    items: [
      "Staff roles, tools, and escalation path rehearsed",
      "Launch-day announcement scheduled in Discord",
      "Greeter roster assigned for the first nights",
      "Rollback plan written: what you do if it goes sideways",
    ],
  },
  {
    day: "Day 0",
    title: "Launch event",
    items: [
      "Open with an event, not just an open gate: storyline, city event, or double-everything night",
      "Clips channel pinned. Ask players to capture moments",
      "Owner and staff visibly in the city all evening",
      "Day-two reason announced before the night ends",
    ],
  },
  {
    day: "Day +1",
    title: "Hotfix window",
    items: [
      "Morning triage: crashes, dupes, economy leaks first",
      "Ship visible fixes fast and say so in Discord. Players forgive bugs they see fixed",
      "Check day-1 return rate. It predicts your month",
      "Thank-you post + clip recap to keep momentum",
    ],
  },
];

export default async function LaunchChecklistPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "FiveM Server Launch Checklist",
    itemListElement: STAGES.flatMap((stage) => stage.items).map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it,
    })),
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}${localePathPrefix(locale) || "/"}` },
      { "@type": "ListItem", position: 2, name: TITLE, item: `${SITE_URL}${localePathPrefix(locale)}/launch-checklist` },
    ],
  };

  return (
    <div className="blogx min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <main id="main-content" className="pb-20">
        <header className="idx-hero px-6">
          <span className="badge">Free checklist</span>
          <h1>
            Launch your server <span className="gradient-text">without the launch-night disaster</span>.
          </h1>
          <p>
            The 14-day countdown we use with coaching clients: freezes, tests, dry runs, and the
            hotfix window. The full checklist is on this page. The email version is printable and
            comes with the weekly Server Owner&apos;s Brief.
          </p>
          <div className="mt-7">
            <LeadMagnetForm magnet="launch-checklist" buttonLabel="Send me the checklist" />
          </div>
        </header>

        <section className="mx-auto max-w-3xl px-6">
          {STAGES.map((stage) => (
            <div key={stage.day} className="blk-steps-card" style={{ marginTop: 16 }}>
              <div className="ttl">
                <span style={{ color: "var(--bx-accent)", fontFamily: "var(--font-mono)", marginRight: 8 }}>
                  {stage.day}
                </span>
                {stage.title}
              </div>
              <ul>
                {stage.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mx-auto mt-14 max-w-3xl px-6">
          <div className="blk-cta" style={{ margin: 0 }}>
            <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em", margin: 0, color: "var(--bx-ink)" }}>
              Want us to check your launch plan against your actual server?
            </h2>
            <p style={{ margin: "8px auto 18px", maxWidth: 460, fontSize: 14, color: "var(--bx-muted)" }}>
              Run the free Server Checkup, or join Elite and we review your launch plan with you,
              week by week.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link
                href={`${localePathPrefix(locale)}/checkup`}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
              >
                Run the free Checkup
              </Link>
              <Link
                href={`${localePathPrefix(locale)}/#pricing`}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
              >
                See Elite
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-12 max-w-3xl px-6">
          <h2 style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.015em", marginBottom: 12, color: "var(--bx-ink)" }}>
            Goes with this checklist
          </h2>
          <div className="related-grid">
            <Link href={`${localePathPrefix(locale)}/blog/fivem-server-launch-checklist-14-days`} className="related-card">
              <div className="t">The full 14-day launch guide</div>
              <div className="m">Every stage explained</div>
            </Link>
            <Link href={`${localePathPrefix(locale)}/learn/how-to-start-a-fivem-server`} className="related-card">
              <div className="t">How to start a FiveM server</div>
              <div className="m">Pillar guide</div>
            </Link>
            <Link href={`${localePathPrefix(locale)}/blog/how-to-test-fivem-server-before-launch`} className="related-card">
              <div className="t">How to test before launch</div>
              <div className="m">Test layers + bug template</div>
            </Link>
            <Link href={`${localePathPrefix(locale)}/learn/how-to-get-players-fivem-server`} className="related-card">
              <div className="t">How to get players</div>
              <div className="m">So launch night fills up</div>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

