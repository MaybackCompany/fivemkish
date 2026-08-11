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
    title: "Return & Refund Policy | FiveM Coach",
    description:
      "Return & Refund Policy for FiveM Coach by KGA TECH FZ LLC. We commit to working with you until you reach your result. All sales are final except a narrow, evidence-based review.",
    alternates: pageAlternates(locale, "/refund"),
  };
}

export default async function RefundPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <>
      <main id="main-content" className="lv2-dense max-w-3xl mx-auto px-5 py-16">
        <h1 className="text-3xl font-semibold font-display leading-[1.15] mb-2">
          Return &amp; Refund Policy
        </h1>
        <p className="text-xs text-muted-foreground mb-10">
          Last updated: June 2026
        </p>

        <div className="space-y-10">
          {/* 1. All Sales Final */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              1. All Sales Are Final
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              FiveM Coach by Quasar is a digital product. Access to courses,
              community, live sessions, downloadable code, templates, coaching,
              and development hours is delivered immediately and cannot be
              returned once granted. For this reason, all purchases &mdash;
              including subscriptions, subscription renewals, lifetime
              purchases, one-time products, add-ons, and Enterprise development
              hours &mdash; are final and non-refundable, except for the narrow,
              evidence-based review described in Section 3.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By completing a purchase and accessing the platform, you expressly
              request immediate performance of the service and acknowledge that,
              to the extent permitted by law, you lose any statutory right of
              withdrawal or &ldquo;cooling-off&rdquo; period once access begins.
            </p>
          </section>

          {/* 2. Our Commitment: Results, Not Refunds */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              2. Our Commitment: Results, Not Refunds
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Instead of money back, we stand behind your outcome. If you do the
              work and follow the program as directed, our commitment is simple:
              we keep working with you until you reach your result.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you complete the required modules or development engagement and
              still have not reached the result we agreed on, we will continue to
              coach, review, and support you at no additional cost until you do.
              This commitment replaces a cash refund and is the remedy we offer
              for dissatisfaction with results.
            </p>
          </section>

          {/* 3. Limited Evidence-Based Review */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              3. Limited Evidence-Based Review
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              A refund will be considered <strong>only</strong> where you submit
              verifiable evidence demonstrating <strong>all</strong> of the
              following, within 14 days of the original purchase:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                You completed at least three (3) full course modules within the
                platform &mdash; or, for Enterprise development, you completed a
                full and uninterrupted one (1) week of the scheduled, mutually
                agreed development engagement;
              </li>
              <li>
                You followed all coaching guidance, recommended steps, and action
                plans exactly as directed; and
              </li>
              <li>
                Despite the above, you achieved no measurable progress toward the
                specific result you stated at the start.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              Module completion, engagement, and coaching guidance are tracked.
              Because outcomes depend on the member doing the work, the burden of
              proof rests entirely with the requester. Any request that does not
              meet every condition above with clear, verifiable evidence will be
              declined. Approval is at our sole and reasonable discretion, and
              our decision is final.
            </p>
          </section>

          {/* 4. No Refunds on Renewals */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              4. No Refunds on Subscription Renewals
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Recurring subscriptions renew automatically. It is solely your
              responsibility to cancel auto-renewal before your renewal date if
              you do not wish to continue.
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Renewal charges are non-refundable under any circumstances,
                including forgetting to cancel, not using the platform, or not
                being aware of your renewal date.
              </li>
              <li>
                We do not pro-rate, partially refund, or credit any renewal
                period, and we do not cancel a billing term mid-cycle for a
                refund.
              </li>
              <li>
                Your renewal date is shown in your account at all times. Managing
                it before it bills is your responsibility, not ours.
              </li>
            </ul>
          </section>

          {/* 5. Situations That Are Never Refundable */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              5. Situations That Are Never Refundable
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              No refund, credit, or chargeback is available for, among other
              things:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>Accidental, mistaken, duplicate, or &ldquo;wrong plan&rdquo; purchases;</li>
              <li>Change of mind, buyer&apos;s remorse, or dissatisfaction that does not meet Section 3;</li>
              <li>Failure to use, log in to, or engage with the platform;</li>
              <li>Failure to cancel a subscription before it renews;</li>
              <li>Accounts suspended or terminated for breach of our Terms or EULA;</li>
              <li>Results you did not achieve without completing the work as directed.</li>
            </ul>
          </section>

          {/* 6. Cancellation */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              6. Cancellation
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              You can turn off auto-renewal at any time from your{" "}
              <Link
                href={localizedPath(locale, "/account")}
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                account page
              </Link>
              . Cancellation stops <strong>future</strong> charges only. It does
              not refund the current or any past billing period, and your access
              continues until the end of the period you already paid for.
            </p>
          </section>

          {/* 7. Chargebacks */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              7. Chargebacks &amp; Payment Disputes
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you have a billing concern, contact us first. Initiating a
              chargeback or payment dispute without first contacting us is a
              breach of these terms. We reserve the right to contest such
              disputes using our access logs, module-completion records, and
              engagement history, and to immediately suspend or terminate the
              account and forfeit any remaining access.
            </p>
          </section>

          {/* 8. How to Request a Review */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              8. How to Request a Review
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              To request the Section 3 review, email{" "}
              <a
                href="mailto:hello@quasaruniversity.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                hello@quasaruniversity.com
              </a>{" "}
              within 14 days of purchase with:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>Your account email and Discord username;</li>
              <li>Date of purchase;</li>
              <li>Evidence of the modules / development week you completed;</li>
              <li>The specific guidance you followed and the result you did not reach.</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              We aim to respond within 5 business days. Approved refunds, if any,
              are issued to the original payment method within 5&ndash;10 business
              days.
            </p>
          </section>

          {/* 9. Your Statutory Rights */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              9. Your Statutory Rights
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nothing in this policy is intended to exclude or limit any right
              you have under mandatory consumer-protection law in your
              jurisdiction that cannot lawfully be excluded. Where such a
              non-waivable right applies, it prevails over this policy to that
              extent only; otherwise, this policy applies to the fullest extent
              permitted by law.
            </p>
          </section>

          {/* 10. Contact */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              10. Contact
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              For questions about this policy, reach us at{" "}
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

