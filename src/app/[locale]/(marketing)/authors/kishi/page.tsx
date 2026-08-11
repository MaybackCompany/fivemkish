import type { Metadata } from "next";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates, SITE_URL } from "@/lib/seo-meta";

// Author / E-E-A-T page. Gives the team's principal a real, crawlable identity
// surface with a stable Person @id (#kishi) that blog/learn authorship and the
// Organization founder both reference, so AI can resolve author authority.
export const dynamic = "force-static";
export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

const KNOWS_ABOUT = [
  "FiveM",
  "QBCore",
  "ESX",
  "QBox",
  "txAdmin",
  "FiveM server development",
  "Lua scripting",
  "Tebex",
];

const SAME_AS = ["https://www.youtube.com/@quasarstore"];

const BIO =
  "Kishi is the founder and lead mentor of FiveM Coach. He built the systems behind Quasar Store, the number one FiveM script marketplace, with 60,000+ scripts sold across 2,000+ launched servers and 6 Tebex Legends awards. Today he leads the coaching, server-audit, and done-for-you build work at FiveM Coach, helping server owners and developers diagnose broken stacks, choose the right framework, and ship production-ready FiveM servers.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  return {
    title: "Kishi, Founder and Lead Mentor at FiveM Coach",
    description:
      "Kishi is the founder and lead mentor of FiveM Coach, the team behind Quasar Store (60,000+ scripts sold, 6x Tebex Legends).",
    alternates: pageAlternates(locale, "/authors/kishi"),
    openGraph: {
      type: "profile",
      title: "Kishi, Founder and Lead Mentor at FiveM Coach",
      description: "The team behind Quasar Store. 60,000+ scripts sold, 6x Tebex Legends.",
      url: localeUrl(locale, "/authors/kishi"),
      images: defaultOgImages("Kishi, Founder and Lead Mentor at FiveM Coach"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function KishiAuthorPage({ params }: Props) {
  const locale = normalizeLocale((await params).locale);

  const personLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#kishi`,
    name: "Kishi",
    url: localeUrl(locale, "/authors/kishi"),
    jobTitle: "Founder & Lead Mentor",
    worksFor: { "@id": `${SITE_URL}/#organization` },
    image: { "@type": "ImageObject", url: `${SITE_URL}/landing-v2-assets/operators/kishi.webp` },
    knowsAbout: KNOWS_ABOUT,
    sameAs: SAME_AS,
    description: BIO,
  };

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "/" },
    { name: "Kishi", path: "/authors/kishi" },
  ]);

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-6 py-20 sm:py-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />

      <nav className="mb-8 text-sm text-foreground/60">
        <a href={localeUrl(locale, "/about")} className="hover:text-foreground">
          About
        </a>{" "}
        / Kishi
      </nav>

      <div className="flex items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/landing-v2-assets/operators/kishi.webp"
          alt="Kishi, founder and lead mentor at FiveM Coach by Quasar"
          width={88}
          height={88}
          className="h-22 w-22 shrink-0 rounded-full border border-border object-cover"
        />
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Kishi</h1>
          <p className="mt-1 text-foreground/70">Founder &amp; Lead Mentor, FiveM Coach by Quasar</p>
        </div>
      </div>

      <p className="mt-8 text-[15px] leading-relaxed text-foreground/90">{BIO}</p>

      <div className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground/60">
          Areas of expertise
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {KNOWS_ABOUT.map((k) => (
            <li
              key={k}
              className="rounded-full border border-border bg-foreground/[0.04] px-3 py-1 text-[13px] text-foreground/80"
            >
              {k}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-10 flex flex-wrap gap-4 text-sm">
        <a
          href="https://www.youtube.com/@quasarstore"
          target="_blank"
          rel="noopener noreferrer me"
          className="font-medium text-accent hover:underline"
        >
          YouTube
        </a>
        <a href={localeUrl(locale, "/about")} className="font-medium text-accent hover:underline">
          About FiveM Coach
        </a>
      </div>
    </main>
  );
}

