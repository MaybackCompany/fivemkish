import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail, Search, Stethoscope, Users } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { LOCALE_META } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, normalizeLocale, pageAlternates } from "@/lib/seo-meta";
import { AuditForm } from "./AuditForm";

// /audit — the commercial Server Audit page. Distinct intent from /checkup:
// /checkup is the free self-serve tool, /audit sells the expert review
// (store power-ups + Elite) with the free path cross-linked up top.

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveM Server Audit by the Quasar Team";
const DESCRIPTION =
  "Get your FiveM server audited. Start with the free self-serve Checkup, or have the Quasar team review your stack with a Performance Audit or Stack Diagnostics.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/audit"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/audit"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

const EXPERT_OPTIONS: { icon: typeof Search; title: string; body: string; cta: string; href: string }[] = [
  {
    icon: Search,
    title: "One-time expert review",
    body: "Performance Audit and Stack Diagnostics power-ups: the Quasar team goes through your actual server, finds what is broken or fighting itself, and hands you a written fix list.",
    cta: "Browse audit power-ups",
    href: "/services",
  },
  {
    icon: Users,
    title: "Ongoing guided reviews",
    body: "The Elite plan: continuous reviews of your project, strategy sessions, and direct answers while you build. The audit becomes a habit instead of a one-off.",
    cta: "Start with Elite",
    href: "/checkout?tier=elite",
  },
];

export default async function AuditPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Server Audit", path: "/audit" },
  ]);

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />

      <main id="main-content">
        {/* Hero */}
        <section className="px-4 pt-16 pb-10 md:pt-24 md:pb-12">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Server Audit
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.15] md:text-4xl">
              Get your server audited by the Quasar team.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Lag, conflicts, and money-wasting scripts rarely announce themselves. An audit finds
              them before your players do. Start free, or go straight to an expert review.
            </p>
          </div>
        </section>

        {/* Free path, prominent cross-link to /checkup */}
        <section className="px-4 pb-10">
          <div className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-accent" strokeWidth={1.5} />
              <h2 className="text-base font-semibold font-display text-foreground">
                The free path: run the Server Checkup now
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              The self-serve Checkup takes 3 minutes: 6 questions, a 0 to 100 score, your top risks,
              and your next step. Instant, free, no email required. Most owners should start here.
            </p>
            <Link
              href={localizedPath(locale, "/checkup")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-colors duration-150 hover:bg-accent-hover"
            >
              Run the free Server Checkup
              <CtaIndicator />
            </Link>
          </div>
        </section>

        {/* Expert path */}
        <section className="px-4 pb-12">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-lg font-semibold font-display text-foreground text-center">
              The expert path: we look at your actual server
            </h2>
            <p className="mt-2 text-sm text-muted-foreground text-center max-w-lg mx-auto">
              When the self-check is not enough, the team that built Quasar Store audits your stack
              directly.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {EXPERT_OPTIONS.map((option) => (
                <div key={option.title} className="flex flex-col rounded-xl border border-border bg-card p-5">
                  <option.icon className="h-5 w-5 text-accent mb-3" strokeWidth={1.5} />
                  <h3 className="text-sm font-semibold font-display text-foreground">{option.title}</h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{option.body}</p>
                  <Link
                    href={localizedPath(locale, option.href)}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-accent transition-colors duration-150 hover:text-accent-hover"
                  >
                    {option.cta}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Email option, kept lead form */}
        <section className="px-4 pb-24">
          <div className="mx-auto max-w-xl">
            <div className="text-center mb-6">
              <div className="inline-flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4" strokeWidth={1.5} />
                <h2 className="text-base font-semibold font-display text-foreground">
                  Prefer your audit results by email?
                </h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                Answer 5 quick questions and we send a personalized recommendation to your inbox.
              </p>
            </div>
            <AuditForm />
          </div>
        </section>
      </main>
    </div>
  );
}

