import type { Metadata } from "next";
import Link from "next/link";
import { localizedPath } from "@/lib/member-navigation";
import { pageAlternates, publicPageRobots } from "@/lib/seo-meta";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";
import { PrivacyConsentControls } from "@/components/analytics/PrivacyConsentControls";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Privacy Policy | FiveMCoach",
    description:
      "Privacy Policy for FiveMCoach by KGA TECH FZ LLC. Learn how we collect, use, and protect your personal data.",
    alternates: pageAlternates(locale, "/privacy"),
    robots: publicPageRobots(locale, "/privacy"),
  };
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <LegalDocumentShell
      locale={locale}
      title="Privacy Policy"
      updated="20 August 2026"
      summary="How KGA TECH FZ LLC collects, uses, protects, and retains personal data when you use FiveMCoach."
    >
        <div className="space-y-10">
          {/* 1. Introduction */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              1. Introduction
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This Privacy Policy explains how KGA TECH FZ LLC
              (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;)
              collects, uses, and protects your personal data when you use
              FiveMCoach at{" "}
              <Link
                href={localizedPath(locale, "/")}
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                fivemcoach.com
              </Link>
              . Optional analytics and attribution do not run unless you
              explicitly allow them.
            </p>
          </section>

          {/* 2. Data We Collect */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              2. Data We Collect
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              We collect the following categories of personal data:
            </p>

            <h3 className="text-base font-semibold font-display mb-2">
              Account Information
            </h3>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1 mb-4">
              <li>Email address</li>
              <li>Discord username and Discord user ID</li>
              <li>Display name and avatar (from Discord)</li>
            </ul>

            <h3 className="text-base font-semibold font-display mb-2">
              Payment Information
            </h3>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1 mb-4">
              <li>
                Payment card details are processed directly by Stripe. We do
                not store your full card number, CVV, or expiration date.
              </li>
              <li>
                We store a Stripe customer ID, subscription status, and
                transaction history.
              </li>
            </ul>

            <h3 className="text-base font-semibold font-display mb-2">
              Usage Data
            </h3>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>Pages visited, features used, and time spent on the platform</li>
              <li>Course progress, lesson completions, and quiz results</li>
              <li>Device type, browser type, IP address, and approximate location</li>
              <li>
                Referral source and landing page, only when you allow analytics
              </li>
            </ul>
          </section>

          {/* 3. How We Use Your Data */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              3. How We Use Your Data
            </h2>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                <strong className="text-foreground">Account management:</strong>{" "}
                to create and maintain your account, authenticate your identity,
                and manage your subscription.
              </li>
              <li>
                <strong className="text-foreground">Service delivery:</strong>{" "}
                to provide access to courses, community features, live sessions,
                and downloadable resources.
              </li>
              <li>
                <strong className="text-foreground">Communication:</strong> to
                send transactional emails (purchase confirmations, password
                resets, subscription updates) and, with your consent,
                educational and promotional communications.
              </li>
              <li>
                <strong className="text-foreground">Analytics:</strong> to
                understand how users interact with the platform, improve our
                content, and optimize the user experience.
              </li>
              <li>
                <strong className="text-foreground">Fraud prevention:</strong>{" "}
                to detect and prevent unauthorized access, abuse, or fraudulent
                activity.
              </li>
              <li>
                <strong className="text-foreground">Legal compliance:</strong>{" "}
                to comply with applicable laws, regulations, and legal
                processes.
              </li>
            </ul>
          </section>

          {/* 4. Third-Party Services */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              4. Third-Party Services
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              We share data with the following third-party services, each of
              which has its own privacy policy:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                <strong className="text-foreground">Stripe</strong> &mdash;
                payment processing. Stripe receives your payment card details
                directly and processes transactions on our behalf.
              </li>
              <li>
                <strong className="text-foreground">Resend</strong> &mdash;
                email delivery. Resend processes your email address to deliver
                transactional and marketing emails.
              </li>
              <li>
                <strong className="text-foreground">Vercel</strong> &mdash;
                hosting and deployment. Vercel may process your IP address and
                request metadata as part of serving the application.
              </li>
              <li>
                <strong className="text-foreground">Database hosting provider</strong>{" "}
                &mdash; account, purchase and service records are stored in our
                managed PostgreSQL database.
              </li>
              <li>
                <strong className="text-foreground">Discord</strong> &mdash;
                authentication. We use Discord OAuth to verify your identity and
                retrieve your username and avatar.
              </li>
              <li>
                <strong className="text-foreground">PostHog</strong> &mdash;
                product analytics, enabled only after consent.
              </li>
              <li>
                <strong className="text-foreground">Google Analytics and Google Tag Manager</strong>{" "}
                &mdash; usage measurement and tag delivery, enabled only after
                consent.
              </li>
              <li>
                <strong className="text-foreground">Opinly</strong> &mdash;
                campaign and conversion attribution. After consent, Opinly may
                receive usage events, an anonymous visitor identifier and, for
                a signed-in user, their email address and user ID.
              </li>
            </ul>
          </section>

          {/* 5. Cookies and Tracking */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              5. Cookies and Tracking
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              We use cookies and similar technologies for the following
              purposes:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                <strong className="text-foreground">Essential cookies:</strong>{" "}
                required for authentication, session management, and core
                platform functionality.
              </li>
              <li>
                <strong className="text-foreground">Analytics cookies:</strong>{" "}
                used by Google Analytics, Google Tag Manager, PostHog and
                Opinly only after you allow analytics.
              </li>
              <li>
                <strong className="text-foreground">Attribution storage:</strong>{" "}
                after consent, the <code>qu_ft</code> and <code>qu_ref</code>{" "}
                values remember the referral source and landing page in a
                cookie and, for first-touch attribution, local storage.
              </li>
              <li>
                <strong className="text-foreground">Preference cookies:</strong>{" "}
                to remember your settings and display preferences.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              You can allow or withdraw optional analytics at any time below.
              Withdrawal removes FiveMCoach referral and first-touch storage
              and stops new client-side analytics events. Disabling essential
              cookies in your browser may prevent core features from working.
            </p>
            <PrivacyConsentControls />
          </section>

          {/* 6. Data Retention */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              6. Data Retention
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We retain your personal data for as long as your account is
              active or as needed to provide services. After account deletion,
              we may retain certain data for up to 90 days for backup and
              recovery purposes, and as required by law (e.g., financial
              records for tax compliance). Optional analytics data is retained
              according to each provider&apos;s configured retention settings and
              applicable deletion requirements.
            </p>
          </section>

          {/* 7. Your Rights */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              7. Your Rights
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Depending on your jurisdiction, you may have the following rights
              regarding your personal data:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                <strong className="text-foreground">Access:</strong> request a
                copy of the personal data we hold about you.
              </li>
              <li>
                <strong className="text-foreground">Rectification:</strong>{" "}
                request correction of inaccurate or incomplete data.
              </li>
              <li>
                <strong className="text-foreground">Deletion:</strong> request
                deletion of your personal data, subject to legal retention
                requirements.
              </li>
              <li>
                <strong className="text-foreground">Portability:</strong>{" "}
                request your data in a structured, machine-readable format.
              </li>
              <li>
                <strong className="text-foreground">Objection:</strong> object
                to processing of your data for marketing purposes.
              </li>
              <li>
                <strong className="text-foreground">Restriction:</strong>{" "}
                request restriction of processing in certain circumstances.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              To exercise any of these rights, contact us at{" "}
              <a
              href="mailto:contact@fivemcoach.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                contact@fivemcoach.com
              </a>
              . We will respond within 30 days.
            </p>
          </section>

          {/* 8. GDPR Compliance */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              8. GDPR Compliance
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you are located in the European Economic Area (EEA), United
              Kingdom, or Switzerland, we process your personal data under the
              following legal bases: (a) your consent, (b) performance of a
              contract (providing the services you subscribed to), (c)
              legitimate interests (improving our platform and preventing
              fraud), and (d) legal obligations. You have the right to withdraw
              consent at any time using the controls in section 5 or by
              contacting us. Data transfers outside the
              EEA are protected by appropriate safeguards, including standard
              contractual clauses.
            </p>
          </section>

          {/* 9. Children's Privacy */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              9. Children&apos;s Privacy
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              FiveMCoach is not intended for children under the age of 13.
              We do not knowingly collect personal data from children under 13.
              If we become aware that we have collected data from a child under
              13, we will take steps to delete that information promptly. If you
              believe a child under 13 has provided us with personal data,
              please contact us at{" "}
              <a
                href="mailto:contact@fivemcoach.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                contact@fivemcoach.com
              </a>
              .
            </p>
          </section>

          {/* 10. Changes to This Policy */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              10. Changes to This Policy
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. When we make
              material changes, we will notify you by email or by posting a
              notice on the platform. Your continued use of FiveMCoach
              after such changes constitutes acceptance of the updated policy.
            </p>
          </section>

          {/* 11. Contact */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              11. Contact
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you have questions about this Privacy Policy or wish to
              exercise your data rights, contact us at{" "}
              <a
                href="mailto:contact@fivemcoach.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                contact@fivemcoach.com
              </a>
              .
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              KGA TECH FZ LLC
              <br />
              United Arab Emirates
            </p>
          </section>
        </div>
    </LegalDocumentShell>
  );
}
