import type { Metadata } from "next";
import Link from "next/link";
import { localizedPath } from "@/lib/member-navigation";
import { pageAlternates } from "@/lib/seo-meta";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Terms of Service | FiveM Coach",
    description:
      "Terms of Service for FiveM Coach, the FiveM coaching, audit, and done-for-you build service operated by KGA TECH FZ LLC.",
    alternates: pageAlternates(locale, "/terms"),
  };
}

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <>
      <main id="main-content" className="lv2-dense max-w-3xl mx-auto px-5 py-16">
        <h1 className="text-3xl font-semibold font-display leading-[1.15] mb-2">
          Terms of Service
        </h1>
        <p className="text-xs text-muted-foreground mb-10">
          Last updated: April 2026
        </p>

        <div className="space-y-10">
          {/* 1. Service Description */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              1. Service Description
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              FiveM Coach by Quasar (<Link href={localizedPath(locale, "/")} className="underline underline-offset-2 hover:text-foreground transition-colors">fivemcoach.com</Link>) is a
              digital education platform operated by KGA TECH FZ LLC, a company
              registered in the United Arab Emirates. The platform provides
              subscription-based access to online courses, community features,
              live sessions, downloadable resources, and educational content
              related to FiveM development.
            </p>
          </section>

          {/* 2. Acceptance of Terms */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              2. Acceptance of Terms
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By accessing or using FiveM Coach by Quasar, you agree to be bound by
              these Terms of Service and all applicable laws and regulations. If
              you do not agree with any of these terms, you must not use the
              service. We reserve the right to update these terms at any time.
              Continued use of the platform after changes constitutes acceptance
              of the revised terms.
            </p>
          </section>

          {/* 3. Subscription Terms */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              3. Subscription Terms
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              FiveM Coach by Quasar offers subscription plans with the following
              billing periods: monthly, quarterly, yearly, and lifetime.
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Recurring subscriptions (monthly, quarterly, yearly)
                automatically renew at the end of each billing period unless
                cancelled before the renewal date.
              </li>
              <li>
                You will be charged the applicable subscription fee at the
                start of each billing period via the payment method on file.
              </li>
              <li>
                Lifetime subscriptions are a one-time payment granting
                indefinite access to the platform for as long as it operates.
              </li>
              <li>
                Prices are subject to change with at least 30 days&apos; notice.
                Existing subscribers will be notified before any price increase
                takes effect on their next renewal.
              </li>
              <li>
                All payments are processed securely through Stripe. KGA TECH FZ
                LLC does not store your full payment card details.
              </li>
            </ul>
          </section>

          {/* 4. Refunds & Results Commitment */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              4. Refunds &amp; Results Commitment
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              All purchases are final. Rather than cash refunds, we stand behind
              your outcome: if you complete the required work and follow the
              program as directed and still have not reached your agreed result,
              we continue coaching and supporting you at no additional cost until
              you do. That commitment is our remedy in place of a refund.
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Subscription renewals, accidental or mistaken payments, duplicate
                payments, change of mind, and non-use are never refundable.
              </li>
              <li>
                A refund is considered only under the narrow, evidence-based
                conditions set out in our Refund Policy, and only within 14 days
                of the original purchase.
              </li>
              <li>
                It is your responsibility to cancel auto-renewal before your
                renewal date. Once a renewal is charged, it is non-refundable.
              </li>
              <li>
                See our{" "}
                <Link
                  href={localizedPath(locale, "/refund")}
                  className="underline underline-offset-2 hover:text-foreground transition-colors"
                >
                  Return &amp; Refund Policy
                </Link>{" "}
                and{" "}
                <Link
                  href={localizedPath(locale, "/eula")}
                  className="underline underline-offset-2 hover:text-foreground transition-colors"
                >
                  EULA
                </Link>{" "}
                for full details.
              </li>
            </ul>
          </section>

          {/* 5. Account Responsibilities */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              5. Account Responsibilities
            </h2>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                You are responsible for maintaining the confidentiality of your
                account credentials and for all activity that occurs under your
                account.
              </li>
              <li>
                You must not share your account access with others or allow
                multiple people to use a single subscription.
              </li>
              <li>
                You agree to provide accurate, current, and complete information
                during registration.
              </li>
              <li>
                You must notify us immediately if you suspect any unauthorized
                use of your account.
              </li>
              <li>
                We reserve the right to suspend or terminate accounts that
                violate these terms, engage in abusive behavior, or attempt to
                circumvent platform restrictions.
              </li>
            </ul>
          </section>

          {/* 6. Intellectual Property */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              6. Intellectual Property
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              All content on FiveM Coach by Quasar, including but not limited to
              courses, videos, text, code examples, downloadable resources,
              graphics, logos, and trademarks, is the exclusive property of KGA
              TECH FZ LLC and is protected by applicable intellectual property
              laws.
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                You are granted a limited, non-exclusive, non-transferable
                license to access and use the content for your personal
                educational purposes only.
              </li>
              <li>
                You may not reproduce, distribute, modify, create derivative
                works from, publicly display, or commercially exploit any
                content without prior written consent from KGA TECH FZ LLC.
              </li>
              <li>
                Code snippets and templates provided in courses may be used in
                your personal FiveM projects. They may not be resold or
                redistributed as educational content.
              </li>
            </ul>
          </section>

          {/* 7. User Content */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              7. User Content
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By posting content in community areas (forums, comments, chat),
              you grant KGA TECH FZ LLC a non-exclusive, royalty-free,
              worldwide license to use, display, and distribute that content
              within the platform. You retain ownership of your original
              content. You must not post content that is illegal, infringing,
              abusive, or violates the rights of others.
            </p>
          </section>

          {/* 8. Limitation of Liability */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              8. Limitation of Liability
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              To the maximum extent permitted by applicable law:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                FiveM Coach by Quasar and KGA TECH FZ LLC are provided &ldquo;as
                is&rdquo; and &ldquo;as available&rdquo; without warranties of
                any kind, whether express or implied.
              </li>
              <li>
                We do not guarantee that the platform will be uninterrupted,
                error-free, or free of harmful components.
              </li>
              <li>
                KGA TECH FZ LLC shall not be liable for any indirect,
                incidental, special, consequential, or punitive damages arising
                from your use of or inability to use the service.
              </li>
              <li>
                Our total liability for any claim arising from the service shall
                not exceed the amount you paid to us in the 12 months preceding
                the claim.
              </li>
              <li>
                We are not responsible for any income, revenue, or results you
                achieve or fail to achieve using the knowledge gained from our
                courses.
              </li>
            </ul>
          </section>

          {/* 9. Dispute Resolution */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              9. Dispute Resolution
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              In the event of a dispute arising from or relating to these Terms
              of Service, both parties agree to first attempt resolution through
              good-faith negotiation by contacting{" "}
              <a
                href="mailto:hello@quasaruniversity.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                hello@quasaruniversity.com
              </a>
              . If a resolution cannot be reached within 30 days, either party
              may pursue binding arbitration in accordance with the rules of the
              Dubai International Arbitration Centre (DIAC). Class action
              lawsuits and class-wide arbitrations are not permitted.
            </p>
          </section>

          {/* 10. Governing Law */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              10. Governing Law
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              These Terms of Service are governed by and construed in accordance
              with the laws of the United Arab Emirates, without regard to its
              conflict of law principles. Any legal proceedings shall be subject
              to the exclusive jurisdiction of the courts of Dubai, UAE.
            </p>
          </section>

          {/* 11. Termination */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              11. Termination
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We may suspend or terminate your access to FiveM Coach by Quasar at any
              time, with or without cause, and with or without notice. Upon
              termination, your right to use the platform ceases immediately.
              Provisions that by their nature should survive termination
              (including intellectual property, limitation of liability, and
              dispute resolution) will remain in effect.
            </p>
          </section>

          {/* 12. Contact */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              12. Contact
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you have questions about these Terms of Service, contact us at{" "}
              <a
                href="mailto:hello@quasaruniversity.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                hello@quasaruniversity.com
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
      </main>
    </>
  );
}

