export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { Wrench, BookOpen, FileCode2, Library, Rocket, Puzzle, Server, Briefcase, Terminal, type LucideIcon } from "@/components/icons";
import { PATHS, tierCounts } from "@/lib/curriculum";
import { CtaCursor } from "@/components/fqs/cta-cursor";
import { FreshBadge } from "@/components/fqs/fresh-badge";
import { LockedModule } from "@/components/access/LockedModule";
import { UpsellBanner } from "@/components/access/UpsellBanner";
import { viewerGate } from "@/components/access/gate";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { normalizeLocale, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { buildBreadcrumb, buildCourse, buildItemListOfItems } from "@/lib/jsonld";
import { db } from "@/lib/db";
import { localePathPrefix } from "@/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: "FiveM School: Server and Scripting Tracks | FiveM Coach",
    description:
      "Member written guides for FiveM. Run a server or write scripts. Every lesson ends with something that boots, runs, or works.",
    alternates: pageAlternates(locale, "/school"),
  };
}

// Only TWO goal tracks are presented: A (run a server) and B (write scripts).
// Track C ("Build the game world") is merged into B in this build, so B's card
// lesson count includes Track C's lessons.
const TRACK_LETTER: Record<string, string> = { server: "A", scripts: "B" };

// Course ItemList JSON-LD (audit 2026-07-12: the /school hub — the page AI
// cites for "learn FiveM" — shipped zero structured data; Course nodes lived
// only inside the homepage ItemList). One Course per visible track; offers =
// the EUR membership range that actually unlocks the school, derived from the
// public offer registry (never hardcoded). Same builders the homepage uses, so the
// nodes merge on the shared #organization provider.
const SCHEMA_CURRENCY = "EUR";

function membershipAccessRangeMinor(): number[] {
  return (["membership", "vip"] as const).flatMap((id) => {
    const price = PUBLIC_PLAN_PAGES[id].price;
    return [price?.monthlyMinor, price?.annualMinor].filter(
      (amount): amount is number => typeof amount === "number",
    );
  });
}

export function buildSchoolJsonLd() {
  const amounts = membershipAccessRangeMinor();
  if (amounts.length === 0) {
    return [
      buildBreadcrumb([
        { name: "Home", item: `${SITE_URL}/` },
        { name: "School", item: `${SITE_URL}/school` },
      ]),
    ];
  }
  const offers = {
    lowPrice: minorUnitsToMajorAmount(Math.min(...amounts), SCHEMA_CURRENCY).toFixed(2),
    highPrice: minorUnitsToMajorAmount(Math.max(...amounts), SCHEMA_CURRENCY).toFixed(2),
    priceCurrency: SCHEMA_CURRENCY,
    offerCount: amounts.length,
  };
  const visibleTracks = PATHS.filter((p) => p.id in TRACK_LETTER);
  const courseList = buildItemListOfItems(
    visibleTracks.map((p) =>
      buildCourse({
        name: `FiveM School, ${p.title}`,
        description: p.desc,
        url: `${SITE_URL}/school/track/${p.id}`,
        providerId: `${SITE_URL}/#organization`,
        offers,
      }),
    ),
  );
  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}/` },
    { name: "School", item: `${SITE_URL}/school` },
  ]);
  return [courseList, breadcrumb];
}

// References & kits: the deep-dive guides, the toolbox, plus the ported hubs,
// all nested under /school. Guides lead the shelf (added first).
const KITS: { href: string; title: string; desc: string; icon: LucideIcon }[] = [
  { href: "/school/guides/qbcore-guide", title: "QBCore guide", desc: "How qb-core itself works: players, money, jobs, commands, and callbacks.", icon: BookOpen },
  { href: "/school/guides/qbcore-jobs-guide", title: "QBCore jobs guide", desc: "Define and edit jobs in QBCore.Shared.Jobs, with the full current job list.", icon: Briefcase },
  { href: "/school/guides/quasar-commands", title: "Quasar Store commands", desc: "Every slash command across the Quasar Store scripts, grouped by resource.", icon: Terminal },
  { href: "/school/toolbox", title: "Toolbox", desc: "Every tool, doc, and resource worth bookmarking, sorted by what you do.", icon: Wrench },
  { href: "/school/cheatsheets", title: "Cheatsheets", desc: "One-page references for Lua, events, callbacks, ox_lib, and SQL.", icon: BookOpen },
  { href: "/school/templates", title: "Templates", desc: "Copy-paste starters: fxmanifest, resources, configs, and SQL.", icon: FileCode2 },
  { href: "/school/resources", title: "Resources", desc: "Deep references: framework matrix, error catalog, planning guides.", icon: Library },
  { href: "/school/starter-kit", title: "Starter kit", desc: "A guided 7-day path from zero to a running, scripted server.", icon: Rocket },
  { href: "/school/expansion", title: "Expansion", desc: "Advanced topics to grow a server past the basics.", icon: Puzzle },
  { href: "/school/server", title: "Server hub", desc: "Hosting, partners, and the operational references for owners.", icon: Server },
];

function KitCard({ href, title, desc, icon: Icon }: { href: string; title: string; desc: string; icon: LucideIcon }) {
  return (
    <Link
      className="school-kit-card"
      href={href}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        border: "1px solid var(--hairline)",
        borderRadius: "var(--fcm-radius-card, 10px)",
        padding: "16px 16px 18px",
        background: "var(--surface)",
        textDecoration: "none",
        height: "100%",
      }}
    >
      <Icon size={20} style={{ color: "var(--accent-strong)" }} aria-hidden="true" />
      <span className="fqs-h" style={{ fontSize: 16.5, color: "var(--fg)" }}>{title}</span>
      <span style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.5 }}>{desc}</span>
    </Link>
  );
}

function TrackCard({ id, base }: { id: string; base: string }) {
  const t = PATHS.find((p) => p.id === id)!;
  const counts = tierCounts(id);
  return (
    <Link className="track-card" href={base + "/track/" + t.id}>
      <span className="tc-letter">{TRACK_LETTER[t.id]}</span>
      <h3 className="fqs-h">{t.title}</h3>
      <p style={{ fontSize: 14, color: "var(--muted)", margin: "2px 0 0" }}>{t.desc}</p>
      <div className="tc-kv">
        <div>
          <div className="k">PICK THIS IF</div>
          <div className="v">{t.startIf}</div>
        </div>
        <div>
          <div className="k">YOU FINISH WITH</div>
          <div className="v">{t.firstProof}</div>
        </div>
      </div>
      <div className="tc-foot">
        <span className="tc-count">
          {counts.core} core <span style={{ color: "var(--muted)", fontWeight: 400 }}>+ {counts.extra} optional &amp; advanced</span>
        </span>
        <span className="tc-go">
          Open track <CtaCursor />
        </span>
      </div>
    </Link>
  );
}

export default async function SchoolHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // Locked-visible AND crawlable: no redirect for anyone. Members get the hub
  // plainly; logged-out visitors and search crawlers get it rendered (in the
  // DOM, behind a blur + upsell) so /school is indexable. Track and lesson
  // pages carry the real crawlable funnel content.
  // Local/preview builds intentionally run without the production database.
  // Do not invoke the DB-backed session gate in that state: the public, locked
  // school overview should remain crawlable and usable instead of throwing.
  const hasDatabase = Boolean(process.env.DATABASE_URL);
  const gate = hasDatabase ? await viewerGate() : null;
  const libraryLocked = gate?.isLocked("library") ?? true;
  const base = `${localePathPrefix(locale)}/school`;
  const coursePreviews = hasDatabase
    ? await db.course
        .findMany({
          where: {
            published: true,
            indexable: true,
            hidden: false,
            archivedAt: null,
          },
          orderBy: [{ position: "asc" }, { title: "asc" }],
          select: { slug: true, title: true, description: true, level: true },
        })
        .catch(() => [])
    : [];

  const jsonLd = buildSchoolJsonLd();

  return (
    <>
      {/* /school sits outside the (marketing) layout — render the site entity
          + the track Course list itself (audit 2026-07-12). */}
      <SiteSchema locale={locale} />
      {jsonLd.map((schema, i) => (
        <script
          key={`school-jsonld-${i}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <LockedModule
        locked={libraryLocked}
        title="The Library is a member feature"
        upsell={<UpsellBanner {...(gate?.upsellFor("library") ?? { variant: "discount" })} locale={locale} />}
      >
      <main>
        {/* Hero */}
        <section className="wrap" style={{ padding: "84px 28px 64px" }}>
          <div style={{ maxWidth: 780 }}>
            <div
              className="eyebrow"
              style={{ marginBottom: 18, display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: 6 }}
            >
              MEMBER GUIDES <span className="sep">·</span> BEGINNER-FIRST <span className="sep">·</span> <FreshBadge compact />
            </div>
            <h1 className="fqs-h" style={{ fontSize: "clamp(40px, 6vw, 68px)" }}>
              Learn FiveM by shipping, not by watching.
            </h1>
            <p style={{ fontSize: 19, color: "var(--fg-2)", margin: "22px 0 8px", maxWidth: 640 }}>
              Run a server or write Lua resources. Every lesson ends with something that actually boots, runs, or works.
            </p>
            <p style={{ fontSize: 15.5, color: "var(--muted)", margin: "0 0 30px", maxWidth: 620 }}>
              Never written Lua? You only need to have seen a variable and a function before. Start at Write scripts, Step 1.
            </p>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <Link className="btn btn-primary btn-big" href={base + "/lessons/first-line-of-lua"}>
                New here? Start with Step 1 <CtaCursor />
              </Link>
              <a className="btn btn-ghost btn-big" href="#tracks">
                I know my goal — pick a track
              </a>
            </div>
          </div>
        </section>
        <hr className="hairline" />

        {/* Tracks */}
        <section id="tracks" className="wrap" style={{ padding: "56px 28px" }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>CHOOSE YOUR GOAL</div>
          <h2 className="fqs-h" style={{ fontSize: 30, marginBottom: 26 }}>
            Two tracks. Pick one outcome.
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18 }}>
            <TrackCard id="server" base={base} />
            <TrackCard id="scripts" base={base} />
          </div>
          <p style={{ fontSize: 14, color: "var(--muted)", marginTop: 18 }}>
            Not sure?{" "}
            <Link href={base + "/lessons/first-line-of-lua"} style={{ color: "var(--accent-strong)", fontWeight: 600 }}>
              Write scripts, Step 1
            </Link>{" "}
            assumes the least and teaches the skills the other track leans on.
          </p>
        </section>
        <hr className="hairline" />

        {/* Public course previews are intentionally indexable. Link them from
            this indexable education hub so discovery does not rely on XML
            alone; lesson content and progress remain access-controlled. */}
        {coursePreviews.length > 0 && (
          <section className="wrap" style={{ padding: "56px 28px" }} aria-labelledby="course-previews-heading">
            <div className="eyebrow" style={{ marginBottom: 8 }}>VIDEO COURSES</div>
            <h2 id="course-previews-heading" className="fqs-h" style={{ fontSize: 30, marginBottom: 8 }}>
              Preview the course library.
            </h2>
            <p style={{ fontSize: 14.5, color: "var(--muted)", margin: "0 0 26px", maxWidth: 640 }}>
              Review the syllabus and instructor focus before choosing a membership. Course lessons unlock according to your plan.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
              {coursePreviews.map((course) => (
                <Link
                  key={course.slug}
                  href={`${localePathPrefix(locale)}/classroom/${course.slug}`}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    border: "1px solid var(--hairline)",
                    borderRadius: 12,
                    padding: "16px 16px 18px",
                    background: "var(--surface)",
                    textDecoration: "none",
                    height: "100%",
                  }}
                >
                  {course.level ? <span className="eyebrow">{course.level}</span> : null}
                  <span className="fqs-h" style={{ fontSize: 16.5, color: "var(--fg)" }}>{course.title}</span>
                  <span style={{ fontSize: 13.5, color: "var(--muted)", lineHeight: 1.5 }}>
                    {course.description || "View the course outline and membership access details."}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
        {coursePreviews.length > 0 && <hr className="hairline" />}

        {/* References & kits */}
        <section className="wrap" style={{ padding: "56px 28px" }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>REFERENCES & KITS</div>
          <h2 className="fqs-h" style={{ fontSize: 30, marginBottom: 8 }}>
            Guides, toolbox, and ready-made kits.
          </h2>
          <p style={{ fontSize: 14.5, color: "var(--muted)", margin: "0 0 26px", maxWidth: 640 }}>
            Everything beside the lessons: deep-dive guides to keep open while you build, the tools worth
            bookmarking, one-page references, copy-paste templates, and a guided starter kit.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
            {KITS.map((k) => (
              <KitCard
                key={k.href}
                href={`${localePathPrefix(locale)}${k.href}`}
                title={k.title}
                desc={k.desc}
                icon={k.icon}
              />
            ))}
          </div>
        </section>
      </main>
      </LockedModule>
    </>
  );
}
