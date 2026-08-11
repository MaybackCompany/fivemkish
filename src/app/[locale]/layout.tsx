import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEFAULT_OG_IMAGE } from "@/lib/seo-meta";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { LocaleSync } from "@/components/LocaleSync";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthSessionProvider } from "@/providers/AuthSessionProvider";
import { UserProvider } from "@/providers/UserProvider";
import { AnalyticsProvider } from "@/providers/AnalyticsProvider";
import { FirstTouch } from "@/components/FirstTouch";
import { OpinlyIdentify } from "@/components/analytics/OpinlyIdentify";
import { CurrencyProvider } from "@/providers/CurrencyProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { Suspense } from "react";
import { PastDueBanner } from "@/components/billing/PastDueBanner";
import { CookieConsent } from "@/components/CookieConsent";
import { RouteProgress } from "@/components/RouteProgress";
import { routing } from "@/i18n/routing";
import { LOCALE_META, type Locale } from "@/i18n/config";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://fivemcoach.com";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const meta = hasLocale(routing.locales, locale) ? LOCALE_META[locale as Locale] : LOCALE_META.en;
  const defaultOgImage = DEFAULT_OG_IMAGE;
  return {
    title: {
      default: "FiveM Coach | FiveM Server Coaching, Audits & Builds",
      template: "%s",
    },
    description:
      "FiveM Coach is the coaching and done-for-you arm of Quasar Store: FiveM server builds, audits, roadmaps, and training for server owners and developers.",
    metadataBase: new URL(siteUrl),
    openGraph: {
      type: "website",
      siteName: "FiveM Coach",
      locale: meta.intlLocale.replace("-", "_"),
      images: [
        {
          url: defaultOgImage,
          width: 1200,
          height: 630,
          alt: "FiveM Coach: FiveM server coaching, audits, and done-for-you builds",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      images: [defaultOgImage],
    },
    // Non-English locales serve identical English content (translations deferred),
    // so keep them out of the index as thin duplicates until real translations
    // ship. follow:true so internal links are still crawled; canonical stays /en.
    robots: locale === "en" ? undefined : { index: false, follow: true },
    alternates: {
      // English-only (translations deferred): advertise only en + x-default so
      // we don't tell crawlers the untranslated locale prefixes are alternates.
      // Per-page canonical consolidation lives in pageAlternates() (seo-meta.ts).
      // localePrefix "as-needed" (2026-08-10): en lives at the bare origin.
      languages: Object.fromEntries([
        [LOCALE_META.en.intlLocale, `${siteUrl}/`],
        ["x-default", `${siteUrl}/`],
      ]),
    },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[9999] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <LocaleSync />
        <ErrorBoundary>
          <ThemeProvider>
            <AnalyticsProvider>
              <CurrencyProvider>
                <AuthSessionProvider>
                  <UserProvider>
                    <OpinlyIdentify />
                    {/* T1.11: records the first channel that sent this visitor,
                        for bare-link arrivals the middleware deliberately skips
                        to keep cached pages cacheable. Renders nothing. */}
                    <FirstTouch />
                    <ToastProvider>
                      <Suspense fallback={null}>
                        <RouteProgress />
                      </Suspense>
                      <PastDueBanner />
                      {children}
                      <CookieConsent />
                    </ToastProvider>
                  </UserProvider>
                </AuthSessionProvider>
              </CurrencyProvider>
            </AnalyticsProvider>
          </ThemeProvider>
        </ErrorBoundary>
      </NextIntlClientProvider>
    </>
  );
}

