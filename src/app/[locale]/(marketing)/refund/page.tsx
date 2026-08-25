import type { Metadata } from "next";
import Link from "next/link";
import { localizedPath } from "@/lib/member-navigation";
import { pageAlternates, publicPageRobots } from "@/lib/seo-meta";
import { LegalDocumentShell } from "@/components/legal/LegalDocumentShell";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Return & Refund Policy | FiveM Coach",
    description:
      "Return and refund terms for FiveMCoach digital access, renewals, and separately scheduled or scoped services from KGA TECH FZ LLC.",
    alternates: pageAlternates(locale, "/refund"),
    robots: publicPageRobots(locale, "/refund"),
  };
}

export default async function RefundPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <LegalDocumentShell
      locale={locale}
      title="Return & Refund Policy"
      updated="August 2026"
      summary="The delivery, review, renewal, and statutory-rights boundaries that apply to FiveMCoach purchases."
    >
        <div className="space-y-10">
          {/* 1. All Sales Final */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              1. All Sales Are Final
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Digital Membership access and any downloadable product expressly
              marked for immediate delivery become available as stated at
              checkout. Private calls, coaching, and scoped implementation are
              scheduled or delivered under their written service terms; they
              are not treated as already delivered at payment. Purchases are
              otherwise final except for the review in Section 3 and rights that
              mandatory consumer-protection law does not permit us to exclude.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              By completing a purchase and accessing the platform, you expressly
              request immediate performance of the service and acknowledge that,
              to the extent permitted by law, you lose any statutory right of
              withdrawal or &ldquo;cooling-off&rdquo; period once access begins.
            </p>
          </section>

          {/* 2. Delivery and support boundaries */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              2. Delivery &amp; Support Boundaries
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              We provide the digital access, support allowance, scheduled call,
              or scoped deliverable described at purchase. If that access or
              delivery is missing or materially different from the written
              terms, contact us so the issue can be reviewed.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              FiveMCoach does not guarantee a player, revenue, ranking, launch,
              or other project result. Outcomes depend on the project, market,
              implementation, compliance, audience, and follow-through.
            </p>
          </section>

          {/* 3. Limited Evidence-Based Review */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              3. Limited Evidence-Based Review
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              A refund or delivery review may be requested within 14 days of the
              original purchase by providing the information needed to identify
              the transaction and the access or delivery issue:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Your account email and purchase date;
              </li>
              <li>
                The purchased plan, product, or written service scope; and
              </li>
              <li>
                Evidence showing the access, scheduled service, or scoped
                deliverable that was not provided as described.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed mt-3">
              We review the request against the checkout record, entitlement,
              written scope, delivery record, and applicable law. This review is
              about what FiveMCoach agreed to provide, not whether a customer
              achieved a commercial or server outcome.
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
              <li>A commercial, player, ranking, or launch result that was never promised.</li>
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
                href="mailto:contact@fivemcoach.com"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                contact@fivemcoach.com
              </a>{" "}
              within 14 days of purchase with:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>Your account email and Discord username;</li>
              <li>Date of purchase;</li>
              <li>The purchased plan, product, or written scope;</li>
              <li>The access or delivery issue and supporting records.</li>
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
