import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpenCheck,
  Boxes,
  FileCheck2,
  Handshake,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { PartnerTrackedAnchor } from "@/components/partners/PartnerTrackedAnchor";
import {
  PARTNERS,
  partnerLinkRel,
  type PartnerDefinition,
} from "@/content/partners";
import { BRAND_NAME, DISCORD_INVITE_URL } from "@/lib/brand";
import { buildNamedItemList } from "@/lib/jsonld";
import { localizedPath } from "@/lib/member-navigation";
import {
  breadcrumbJsonLd,
  DEFAULT_OG_IMAGE,
  defaultOgImages,
  localeUrl,
  normalizeLocale,
  pageAlternates,
} from "@/lib/seo-meta";

export const dynamic = "force-static";
export const revalidate = 3600;

const TITLE = `${BRAND_NAME} Partners | FiveM Tools & Teams`;
const DESCRIPTION =
  `Meet FiveForge and ZeroTrust, the FiveM tools and teams ${BRAND_NAME} works with to help server owners create assets and protect live servers.`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const canonical = localeUrl("en", "/partners");

  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/partners"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: canonical,
      type: "website",
      siteName: BRAND_NAME,
      images: defaultOgImages(`${BRAND_NAME} partners`),
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

function PartnerDossier({
  partner,
  locale,
}: {
  partner: PartnerDefinition;
  locale: string;
}) {
  const rel = partnerLinkRel(partner);
  const policy = partner.relationship.classification;

  return (
    <article
      id={partner.id}
      className="card scroll-mt-28 lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-9"
    >
      <div className="flex items-start lg:block">
        <div className="grid aspect-square w-[120px] shrink-0 place-items-center overflow-hidden rounded-[var(--r-lg)] border border-border-strong bg-[var(--surface-hi)] p-4 sm:w-[148px] lg:w-[190px] lg:p-6">
          <Image
            src={partner.logo.src}
            alt={`${partner.name} logo`}
            width={partner.logo.width}
            height={partner.logo.height}
            unoptimized={partner.logo.src.endsWith(".svg")}
            className="h-auto max-h-full w-full object-contain"
          />
        </div>
      </div>

      <div className="mt-6 min-w-0 lg:mt-0">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="t-h2">
            {partner.name}
          </h2>
          <span className="chip chip--orange min-h-8 px-3">
            {partner.category}
          </span>
        </div>

        <div className="mt-5 max-w-[76ch] space-y-3.5">
          {partner.paragraphs.map((paragraph) => (
            <p
              key={paragraph}
              className="text-[15px] leading-7 text-muted-foreground"
            >
              {paragraph}
            </p>
          ))}
        </div>

        <p className="mt-6 rounded-[var(--r-md)] border border-[var(--accent-line)] bg-[var(--accent-ghost)] px-4 py-3 text-[13px] leading-6 text-foreground/85">
          {partner.relationship.disclosure}
        </p>

        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          {partner.facts.map((fact) => (
            <div
              key={`${fact.value}-${fact.label}`}
              className="rounded-[var(--r-lg)] border border-border bg-foreground/[0.025] p-4"
            >
              <dt className="font-mono text-[15px] font-semibold text-foreground">
                {fact.value}
              </dt>
              <dd className="mt-1 text-[12px] leading-5 text-muted-foreground">
                {fact.label}
              </dd>
              <PartnerTrackedAnchor
                href={fact.sourceUrl}
                event="outbound"
                partner={partner.id}
                placement="fact_source"
                kind={fact.kind}
                policy={policy}
                locale={locale}
                target="_blank"
                rel={rel}
                className="mt-3 inline-flex min-h-11 items-center text-[12px] font-medium text-brand underline decoration-[var(--accent-line)] underline-offset-4 transition-colors hover:text-[var(--accent-hover)]"
              >
                Source for {fact.value}, reviewed {fact.checkedAt}
              </PartnerTrackedAnchor>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap gap-3" aria-label={`${partner.name} links`}>
          {partner.links.map((link) => (
            <PartnerTrackedAnchor
              key={link.href}
              href={link.href}
              event="outbound"
              partner={partner.id}
              placement="dossier_link"
              kind={link.kind}
              policy={policy}
              locale={locale}
              target="_blank"
              rel={rel}
              buttonVariant="outline"
              buttonSize="lg"
              className="min-h-11 px-4"
            >
              {link.label}
            </PartnerTrackedAnchor>
          ))}
        </div>

        {partner.jointContent.length > 0 ? (
          <div className="mt-7 border-t border-border pt-6">
            <h3
              className="text-[13px] font-semibold uppercase tracking-[0.08em] text-foreground/70"
            >
              Work we published together
            </h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {partner.jointContent.map((item) => (
                <li key={item.href}>
                  {item.host === "fivemcoach" ? (
                    <Link
                      href={localizedPath(locale, item.href)}
                      className="flex min-h-11 items-center gap-2 rounded-[var(--r-md)] border border-border px-3 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:border-[var(--accent-line)] hover:text-brand"
                    >
                      <BookOpenCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                      {item.title}
                    </Link>
                  ) : (
                    <PartnerTrackedAnchor
                      href={item.href}
                      event="outbound"
                      partner={partner.id}
                      placement="joint_content"
                      kind="announcement"
                      policy={policy}
                      locale={locale}
                      target="_blank"
                      rel={rel}
                      className="flex min-h-11 items-center gap-2 rounded-[var(--r-md)] border border-border px-3 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:border-[var(--accent-line)] hover:text-brand"
                    >
                      <FileCheck2 className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                      {item.title}
                    </PartnerTrackedAnchor>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </article>
  );
}

const PARTNERSHIP_PRINCIPLES = [
  {
    icon: BookOpenCheck,
    title: "Publish useful joint work",
    body: "Build original guides, interviews, tutorials, or case studies with named expertise and a clear reason for both audiences to read them.",
  },
  {
    icon: FileCheck2,
    title: "Keep listings reviewed",
    body: "Use verified product facts, local brand assets, dated sources, and a plain disclosure of any commercial relationship.",
  },
  {
    icon: Boxes,
    title: "Connect complementary work",
    body: "Partner where the tools or services solve different parts of the same server-owner problem. Reciprocal links stay optional and editorial.",
  },
] as const;

export default async function PartnersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const canonical = localeUrl("en", "/partners");
  const breadcrumb = breadcrumbJsonLd("en", [
    { name: "Home", path: "" },
    { name: "Partners", path: "/partners" },
  ]);
  const itemList = buildNamedItemList({
    name: `${BRAND_NAME} partners`,
    description: DESCRIPTION,
    numberOfItems: PARTNERS.length,
    elements: PARTNERS.map((partner) => ({
      name: partner.name,
      url: `${canonical}#${partner.id}`,
    })),
  });

  return (
    <main id="main-content" className="mx-auto max-w-[1200px] px-6 pb-24">
      {[breadcrumb, itemList].map((schema) => (
        <script
          key={schema["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <header className="relative max-w-[780px] py-[clamp(72px,8vh,112px)]">
        <div
          className="pointer-events-none absolute -left-24 top-0 -z-10 h-72 w-72 rounded-full opacity-30 blur-3xl"
          style={{ background: "var(--accent-ghost)" }}
          aria-hidden="true"
        />
        <span className="t-eyebrow inline-flex items-center gap-2 text-brand">
          <Handshake className="h-4 w-4" aria-hidden="true" />
          {BRAND_NAME} ecosystem
        </span>
        <h1 className="t-display mt-5">
          Partners for the work around your FiveM server
        </h1>
        <p className="partners-answer mt-5 max-w-[72ch] text-[16px] leading-7 text-muted-foreground sm:text-[17px]">
          {BRAND_NAME} works with FiveForge for browser-based asset tooling and
          ZeroTrust for live-server security. Each listing explains where the
          partner fits, cites the product facts we rely on, and discloses the
          relationship before any outbound link.
        </p>
      </header>

      <section aria-labelledby="partner-directory" className="space-y-6 sm:space-y-8">
        <h2 id="partner-directory" className="sr-only">
          Partner directory
        </h2>
        {PARTNERS.map((partner) => (
          <PartnerDossier key={partner.id} partner={partner} locale={locale} />
        ))}
      </section>

      <section
        aria-labelledby="become-a-partner"
        className="pt-[clamp(72px,8vh,112px)]"
      >
        <div className="max-w-[700px]">
          <span className="t-eyebrow text-brand">
            Build together
          </span>
          <h2
            id="become-a-partner"
            className="t-h1 mt-3"
          >
            Become a {BRAND_NAME} partner
          </h2>
          <p className="mt-4 text-[15px] leading-7 text-muted-foreground">
            The best partnerships make the work clearer for server owners. We
            look for complementary expertise, useful shared content, and a
            relationship both teams can explain in plain language.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PARTNERSHIP_PRINCIPLES.map((principle) => (
            <div key={principle.title} className="card">
              <span className="grid h-11 w-11 place-items-center rounded-[var(--r-md)] border border-[var(--accent-line)] bg-[var(--accent-ghost)] text-brand">
                <principle.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="t-h3 mt-5">
                {principle.title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-6 text-muted-foreground">
                {principle.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        className="card mt-12 overflow-hidden sm:flex sm:items-center sm:justify-between sm:gap-8"
        style={{
          background: "var(--accent-ghost)",
          borderColor: "var(--accent-line)",
        }}
      >
        <div className="max-w-[680px]">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              Partnership conversations
            </span>
          </div>
          <h2 className="t-h2 mt-3">
            Bring a useful collaboration idea
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-muted-foreground">
            Tell us what you build, who it helps, and one original piece of work
            we could create together. We review fit before adding any listing or
            link.
          </p>
        </div>
        <PartnerTrackedAnchor
          href={DISCORD_INVITE_URL}
          event="application"
          placement="partners_footer"
          locale={locale}
          target="_blank"
          rel="noopener noreferrer"
          buttonVariant="default"
          buttonSize="lg"
          className="mt-6 min-h-12 shrink-0 px-5 sm:mt-0"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Talk partnerships on Discord
        </PartnerTrackedAnchor>
      </section>
    </main>
  );
}

