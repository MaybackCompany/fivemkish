import type { Metadata } from "next";
import Link from "next/link";
import { pageAlternates } from "@/lib/seo-meta";
import { localePathPrefix } from "@/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "End User License Agreement (EULA) | FiveM Coach",
    description:
      "End User License Agreement for FiveM Coach by KGA TECH FZ LLC, governing your license to use the platform, courses, code, and templates.",
    alternates: pageAlternates(locale, "/eula"),
  };
}

export default async function EulaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <>
      <main id="main-content" className="lv2-dense max-w-3xl mx-auto px-5 py-16">
        <h1 className="text-3xl font-semibold font-display leading-[1.15] mb-2">
          End User License Agreement
        </h1>
        <p className="text-xs text-muted-foreground mb-10">
          Last updated: June 2026
        </p>

        <div className="space-y-10">
          {/* 1. Agreement */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              1. This Agreement
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This End User License Agreement (&ldquo;EULA&rdquo;) is a legal
              agreement between you and KGA TECH FZ LLC, a company registered in
              the United Arab Emirates (&ldquo;we&rdquo;, &ldquo;us&rdquo;),
              governing your access to and use of FiveM Coach by Quasar
              (fivemcoach.com), including all courses, videos, written material,
              source code, scripts, templates, configurations, downloadable
              resources, tools, and community features (collectively, the
              &ldquo;Licensed Materials&rdquo;). By purchasing, accessing, or
              using the Licensed Materials, you accept this EULA. It applies in
              addition to our{" "}
              <Link href={`${localePathPrefix(locale)}/terms`} className="underline underline-offset-2 hover:text-foreground transition-colors">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href={`${localePathPrefix(locale)}/refund`} className="underline underline-offset-2 hover:text-foreground transition-colors">
                Refund Policy
              </Link>
              .
            </p>
          </section>

          {/* 2. License Grant */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              2. License Grant
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Subject to your compliance with this EULA and an active, paid
              entitlement where required, we grant you a limited, personal,
              non-exclusive, non-transferable, non-sublicensable, and revocable
              license to:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Access and view the Licensed Materials for your own learning;
                and
              </li>
              <li>
                Use the code, scripts, templates, and configurations we provide
                within FiveM servers and projects that you own or operate (or
                operate for a client), in object or source form, as part of a
                functioning product.
              </li>
            </ul>
          </section>

          {/* 3. Restrictions */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              3. Restrictions
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              You may not, and may not permit any third party to:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground leading-relaxed space-y-1.5 ml-1">
              <li>
                Resell, sublicense, rent, lease, share, or redistribute the
                Licensed Materials, in whole or in part, including reselling or
                repackaging code, scripts, or templates as standalone products,
                template packs, or educational content;
              </li>
              <li>
                Share your account, login, or access with anyone, or allow more
                than one person to use a single entitlement;
              </li>
              <li>
                Reproduce, publicly post, mirror, stream, or distribute paid
                course content, recordings, or downloads outside the platform;
              </li>
              <li>
                Use the Licensed Materials to build, train, or operate a
                competing course, coaching, or educational offering;
              </li>
              <li>
                Scrape, bulk-download, reverse engineer (except where that
                restriction is prohibited by law), or circumvent access controls,
                paywalls, or rate limits; or
              </li>
              <li>
                Remove or alter any copyright, trademark, or proprietary notice.
              </li>
            </ul>
          </section>

          {/* 4. Ownership */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              4. Ownership
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The Licensed Materials are licensed, not sold. All intellectual
              property rights in the Licensed Materials remain the exclusive
              property of KGA TECH FZ LLC and its licensors. Except for the
              limited license in Section 2, no rights are granted to you, whether
              by implication, estoppel, or otherwise. Code you write yourself in
              your own projects remains yours; the components, templates, and
              materials we supply remain ours.
            </p>
          </section>

          {/* 5. Third-Party & Open-Source Components */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              5. Third-Party Components
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              FiveM, its frameworks (such as ESX and QBox), and certain
              dependencies are owned by their respective owners and governed by
              their own licenses and terms. Nothing in this EULA grants you
              rights to any third-party software, and you are responsible for
              complying with the applicable third-party licenses when you use
              them alongside our Licensed Materials.
            </p>
          </section>

          {/* 6. Termination */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              6. Termination
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This license is effective until terminated. It ends automatically
              if your entitlement lapses or if you breach this EULA. On
              termination, you must stop accessing the Licensed Materials and
              delete any downloaded course content, recordings, and unmodified
              templates in your possession. Code already deployed into a live
              project you own may remain in that project, subject to the
              restrictions in Section 3.
            </p>
          </section>

          {/* 7. No Warranty */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              7. Disclaimer of Warranties
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The Licensed Materials are provided &ldquo;as is&rdquo; and
              &ldquo;as available&rdquo; without warranties of any kind, whether
              express or implied, including fitness for a particular purpose,
              merchantability, and non-infringement. Code and templates are
              educational examples; you are responsible for testing, securing,
              and maintaining anything you deploy. We do not warrant any
              particular result, ranking, revenue, or outcome.
            </p>
          </section>

          {/* 8. Limitation of Liability */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              8. Limitation of Liability
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              To the maximum extent permitted by law, KGA TECH FZ LLC shall not
              be liable for any indirect, incidental, special, consequential, or
              punitive damages, or for any loss of data, revenue, or profits,
              arising from your use of the Licensed Materials. Our total
              liability for any claim shall not exceed the amount you paid us in
              the 12 months preceding the claim.
            </p>
          </section>

          {/* 9. Governing Law */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              9. Governing Law
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              This EULA is governed by the laws of the United Arab Emirates,
              without regard to conflict-of-law principles, and disputes are
              subject to the dispute-resolution and jurisdiction provisions of
              our{" "}
              <Link href={`${localePathPrefix(locale)}/terms`} className="underline underline-offset-2 hover:text-foreground transition-colors">
                Terms of Service
              </Link>
              .
            </p>
          </section>

          {/* 10. Contact */}
          <section>
            <h2 className="text-xl font-semibold font-display mb-3">
              10. Contact
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Questions about this EULA? Contact{" "}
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

