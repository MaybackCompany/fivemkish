import type { Metadata } from "next";
import { LOCALE_META } from "@/i18n/config";
import {
  breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, faqJsonLd,
  localeUrl, normalizeLocale, pageAlternates,
} from "@/lib/seo-meta";
import { ServerCostClient } from "./ServerCostClient";

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveM Server Cost: Free 2-Minute Calculator";
const DESCRIPTION =
  "Free calculator: tick what your FiveM server needs and see the honest cost to launch and run it. Scripts, hosting and assets totaled in 2 minutes.";

// Factual FAQ (no guarantees, no income claims). Single source: feeds both the
// visible FAQ section below and the FAQPage JSON-LD.
const FAQ = [
  {
    q: "How much does a FiveM server cost to start?",
    a: "A starter server is roughly EUR 100 to 350 one-time for core scripts, plus about EUR 20 to 90 per month for the FiveM Element Club and hosting. Your real number depends on the scripts and quality you pick.",
  },
  {
    q: "What are the monthly costs of running a FiveM server?",
    a: "The recurring costs are the FiveM Element Club (about EUR 13 to 44 per month for higher slots and asset streaming) and your hosting or VPS (about EUR 5 to 45 per month). A website and Discord boosts are optional extras.",
  },
  {
    q: "Do I need to pay for FiveM?",
    a: "FiveM itself is free to run, but higher player slots and streaming custom assets require a paid Cfx.re Element Club tier.",
  },
  {
    q: "Is it cheaper to build a FiveM server myself or get help?",
    a: "Doing it yourself costs the least money and the most time. Guided coaching and done-for-you builds cost more up front but get you live faster with fewer costly mistakes.",
  },
  {
    q: "How much does a FiveM server cost per month?",
    a: "Plan on roughly EUR 20 to 90 per month, covering hosting and the FiveM Element Club. Scripts are mostly one-time purchases, so they add little to the monthly bill.",
  },
  {
    q: "Can I run a FiveM server on my home PC?",
    a: "Technically yes, and it works fine for testing. For a public server, uptime, port forwarding, and DDoS exposure make a small VPS the practical default.",
  },
];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/fivem-server-cost"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/fivem-server-cost"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function ServerCostPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "FiveM Server Cost", path: "/fivem-server-cost" },
  ]);
  const faq = faqJsonLd(FAQ.map((f) => ({ q: f.q, a: f.a })));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
      <main id="main-content">
        <ServerCostClient />
        {/* Visible FAQ (same source as the FAQPage JSON-LD above) */}
        <section className="px-4 pb-24">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-center font-display text-xl font-semibold md:text-2xl">
              FiveM server cost FAQ
            </h2>
            <div className="mt-7 flex flex-col gap-3">
              {FAQ.map((f) => (
                <div key={f.q} className="rounded-2xl border border-border bg-card p-5 md:p-6">
                  <h3 className="font-display text-base font-semibold leading-snug text-foreground">
                    {f.q}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              <a
                href="/blog/how-much-does-a-fivem-server-cost"
                className="font-medium text-accent underline-offset-4 hover:underline"
              >
                Read the full 2026 cost breakdown
              </a>
            </p>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              Want it built instead?{" "}
              <a
                href="/fivem-server-for-sale"
                className="font-medium text-accent underline-offset-4 hover:underline"
              >
                See servers for sale from EUR 590
              </a>
            </p>
          </div>
        </section>
      </main>
    </>
  );
}

