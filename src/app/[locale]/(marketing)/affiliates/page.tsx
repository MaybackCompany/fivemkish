import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { Share2, DollarSign, Users, Youtube, PenLine, Megaphone, Check, ArrowRight } from "lucide-react";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import { DcSurface } from "@/components/dc/DcSurface";
import { formatMinorUnits, PRICING } from "@/lib/pricing-matrix";
import { AFFILIATE_COMMISSION_RATE } from "@/lib/affiliates";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, normalizeLocale, pageAlternates, SITE_URL } from "@/lib/seo-meta";

// Affiliate program pays a flat percentage of every payment each referred
// member makes (recurring). Member-pays figures derive from the pricing matrix
// (single source of truth) in USD so this table can never drift from checkout.
// Monthly rows pay the commission every billing cycle; yearly rows on renewal.
// Reskin: Claude Design "FiveM Coach Affiliate" — rendered inside the scoped
// `.dc-surface` token layer; the (marketing) layout keeps LandingNav + footer.

function usd(minor: number): string {
  return formatMinorUnits(minor, "USD");
}

function commission(minor: number): string {
  return usd(Math.round(minor * AFFILIATE_COMMISSION_RATE));
}

type Row = { plan: string; pays: string; earn: string; best: boolean };

const affiliateEarnings: ReadonlyArray<Row> = [
  { plan: "Builder Monthly", pays: `${usd(PRICING.pro.monthly.USD)}/mo`, earn: `${commission(PRICING.pro.monthly.USD)}/mo`, best: false },
  { plan: "Builder Yearly", pays: `${usd(PRICING.pro.yearly.USD)}/yr`, earn: `${commission(PRICING.pro.yearly.USD)}/yr`, best: false },
  { plan: "Elite Monthly", pays: `${usd(PRICING.elite.monthly.USD)}/mo`, earn: `${commission(PRICING.elite.monthly.USD)}/mo`, best: false },
  { plan: "Elite Yearly", pays: `${usd(PRICING.elite.yearly.USD)}/yr`, earn: `${commission(PRICING.elite.yearly.USD)}/yr`, best: true },
];

const STEPS = [
  { n: "1", icon: Share2, title: "Log in", desc: "Every member is an affiliate. Open your dashboard and your link is ready." },
  { n: "2", icon: Users, title: "Share your link", desc: "Share it with your community, Discord, or content." },
  { n: "3", icon: DollarSign, title: "Earn 20%", desc: "Get 20% of every payment from members you refer. Recurring, not one-time." },
] as const;

const WHO_FOR = [
  { icon: Youtube, title: "YouTube content creators", desc: "Drop your link in descriptions and pinned comments." },
  { icon: DiscordIcon, title: "Discord server owners", desc: "Pin it in your own server's resources channel." },
  { icon: Megaphone, title: "FiveM community leaders", desc: "Recommend it when someone asks how to start." },
  { icon: PenLine, title: "Tutorial makers & bloggers", desc: "Link it from guides and write-ups you publish." },
] as const;

const FAQ = [
  { q: "How do I get paid?", a: "We pay via PayPal or bank transfer monthly. Minimum payout threshold is $50. Set your payout email in the affiliate dashboard." },
  { q: "When do I get paid?", a: "Commissions are calculated on the 1st of each month and paid by the 15th for the previous month's referrals." },
  { q: "Is the commission really recurring?", a: "Yes. You earn 20% of every payment a referred member makes, monthly or yearly, for as long as they stay subscribed." },
  { q: "What happens if a referred member refunds?", a: "The matching commission is removed from your pending balance. You only earn on payments we keep." },
  { q: "Can I refer myself or use my own link at checkout?", a: "No. Self-referrals are blocked automatically and fraudulent activity forfeits unpaid commissions." },
  { q: "Can I stack my link with coupons or promos?", a: "Your link tracks the referral; any discount the member uses changes what they pay, and your 20% applies to the amount actually charged." },
  { q: "Can I promote on Discord?", a: "Yes. Share your link in your own Discord server, DMs, or community channels. Do not spam public servers, that violates our terms." },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Refer & Earn | FiveM Coach Affiliate Program",
    description: "Earn 20% recurring commission by referring FiveM server owners and developers to FiveM Coach.",
    alternates: pageAlternates(locale, "/affiliates"),
    openGraph: {
      title: "FiveM Coach Affiliate Program",
      description: "Earn 20% recurring commission by referring FiveM server owners and developers.",
      url: `${SITE_URL}/${normalizeLocale(locale)}/affiliates`,
      type: "website",
      siteName: "FiveM Coach",
      images: defaultOgImages("FiveM Coach Affiliate Program"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

const surface = { background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow)" };

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="dc-mono inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--faint)" }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--accent)" }} />
      {children}
    </span>
  );
}

export default async function AffiliatesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  // FAQPage JSON-LD from the same FAQ const the page renders (single source,
  // cannot drift) + a BreadcrumbList. Highest-leverage GEO addition here: the
  // payout/recurrence answers are already citation-shaped.
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Affiliates", path: "/affiliates" },
  ]);

  return (
    <DcSurface>
      {[faqLd, breadcrumb].map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <main id="main-content" className="dc-fade-in mx-auto max-w-[1120px] px-5 pb-20">
        {/* HERO */}
        <section className="pt-12 pb-4 text-center">
          <Eyebrow>Affiliate program</Eyebrow>
          {/* "forever" was an absolute earnings-duration promise the FAQ itself
              contradicts (commissions end when the member unsubscribes). */}
          <h1 className="mx-auto mt-4 max-w-3xl text-[40px] font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-[54px]">
            Earn <span style={{ color: "var(--accent)" }}>20%</span> of every payment, on every renewal
          </h1>
          <p className="mx-auto mt-4 max-w-[620px] text-[15px] leading-relaxed sm:text-base" style={{ color: "var(--text-2)" }}>
            Refer server owners and developers to FiveM Coach. You earn 20% of every payment they make,
            on every renewal, for as long as they stay.
          </p>
          <div className="mt-7 flex flex-col items-center gap-3">
            <Link
              href="/affiliates/dashboard"
              className="inline-flex h-12 items-center gap-2 rounded-xl px-6 text-[14.5px] font-semibold"
              style={{ background: "var(--accent)", color: "var(--accent-fg)", boxShadow: "0 12px 30px -10px var(--accent-line)" }}
            >
              Get my referral link
              <Check className="h-4 w-4" strokeWidth={2.4} />
            </Link>
            <a href="#earnings" className="text-[13px] font-medium" style={{ color: "var(--text-2)" }}>
              See what you earn per referral
            </a>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {["20% recurring", "Paid monthly by the 15th", "$50 minimum payout"].map((fact) => (
              <span
                key={fact}
                className="dc-mono inline-flex h-[34px] items-center rounded-full border px-4 text-[11px] uppercase tracking-[0.08em]"
                style={{ ...surface, color: "var(--text-2)", boxShadow: "none" }}
              >
                {fact}
              </span>
            ))}
          </div>
        </section>

        {/* STEPS */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border p-5" style={surface}>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-3">
                  <span
                    className="dc-mono grid h-[30px] w-[30px] place-items-center rounded-[9px] border text-[13px] font-bold"
                    style={{ background: "var(--accent-soft)", borderColor: "var(--accent-line)", color: "var(--accent)" }}
                  >
                    {s.n}
                  </span>
                  <span className="text-[15px] font-bold">{s.title}</span>
                </span>
                <s.icon className="h-[17px] w-[17px]" style={{ color: "var(--faint)" }} strokeWidth={1.9} aria-hidden />
              </div>
              <p className="mt-3 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>{s.desc}</p>
            </div>
          ))}
        </section>

        {/* THE MATH */}
        <section id="earnings" className="scroll-mt-28">
          <div className="mt-16 text-center"><Eyebrow>The math</Eyebrow></div>
          <h2 className="mt-3 text-center text-[34px] font-extrabold tracking-[-0.03em]">What you earn per referral</h2>
          <div className="mt-6 overflow-hidden rounded-[18px] border" style={surface}>
            <table className="w-full">
              <thead>
                <tr className="border-b dc-mono text-[10.5px] uppercase tracking-[0.12em]" style={{ borderColor: "var(--border)" }}>
                  <th className="px-5 py-4 text-left font-medium" style={{ color: "var(--faint)" }}>Plan referred</th>
                  <th className="px-5 py-4 text-right font-medium" style={{ color: "var(--faint)" }}>Member pays</th>
                  <th className="px-5 py-4 text-right font-medium" style={{ color: "var(--accent)" }}>You earn</th>
                </tr>
              </thead>
              <tbody>
                {affiliateEarnings.map((r) => (
                  <tr
                    key={r.plan}
                    className="border-b last:border-b-0"
                    style={{ borderColor: "var(--border)", background: r.best ? "var(--accent-soft)" : "transparent" }}
                  >
                    <td className="px-5 py-[18px]">
                      <Link href="/pricing" className="text-[15px] font-semibold hover:underline">
                        {r.plan}
                      </Link>
                      {r.best && (
                        <span
                          className="dc-mono ml-2.5 rounded-md px-[7px] py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em]"
                          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                        >
                          Best payout
                        </span>
                      )}
                    </td>
                    <td className="dc-mono px-5 py-[18px] text-right text-[14px]" style={{ color: "var(--muted)" }}>{r.pays}</td>
                    <td className="dc-mono px-5 py-[18px] text-right text-[16px] font-bold" style={{ color: "var(--accent)" }}>{r.earn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-[13px]" style={{ color: "var(--muted)" }}>
            Commissions recur on every payment, monthly or yearly, for as long as the referred member stays subscribed.
          </p>
        </section>

        {/* WHO FOR */}
        <section>
          <div className="mt-16 text-center"><Eyebrow>Made for sharers</Eyebrow></div>
          <h2 className="mt-3 text-center text-[34px] font-extrabold tracking-[-0.03em]">Who this is for</h2>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {WHO_FOR.map((w) => (
              <div key={w.title} className="flex items-start gap-3.5 rounded-2xl border p-5" style={surface}>
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border"
                  style={{ background: "var(--accent-soft)", borderColor: "var(--accent-line)", color: "var(--accent)" }}
                >
                  <w.icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <div className="text-[15px] font-bold">{w.title}</div>
                  <div className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>{w.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* START TODAY */}
        <section className="mt-12">
          <div className="rounded-[20px] border p-11 text-center" style={surface}>
            <Eyebrow>Start today</Eyebrow>
            <h2 className="mx-auto mt-3.5 max-w-lg text-[30px] font-extrabold leading-tight tracking-[-0.03em]">
              Your link already exists. Sharing it is the only step left.
            </h2>
            <Link
              href="/affiliates/dashboard"
              className="mt-5 inline-flex h-[46px] items-center gap-2 rounded-xl px-[22px] text-[14px] font-semibold"
              style={{ background: "var(--accent)", color: "var(--accent-fg)", boxShadow: "0 12px 30px -10px var(--accent-line)" }}
            >
              Open your affiliate dashboard
              <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
            </Link>
            <p className="mt-3.5 text-[13px]" style={{ color: "var(--muted)" }}>
              Log in with your member account. Your referral link is ready the moment you do.
            </p>
            <p className="mt-2 text-[13px]" style={{ color: "var(--muted)" }}>
              Not a member yet?{" "}
              <Link href="/pricing" className="font-medium underline underline-offset-2" style={{ color: "var(--text-2)" }}>
                See the plans
              </Link>
            </p>
          </div>
        </section>

        {/* FAQ */}
        <section>
          <div className="mt-16 text-center"><Eyebrow>Before you ask</Eyebrow></div>
          <h2 className="mt-3 text-center text-[34px] font-extrabold tracking-[-0.03em]">Questions</h2>
          <div className="mt-6 flex flex-col gap-3">
            {FAQ.map((f) => (
              <div key={f.q} className="rounded-[14px] border px-5 py-[18px]" style={surface}>
                <div className="text-[15px] font-bold">{f.q}</div>
                <div className="mt-2 text-[13.5px] leading-relaxed" style={{ color: "var(--muted)" }}>{f.a}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-[13px]" style={{ color: "var(--muted)" }}>
            Program rules live in{" "}
            <Link href="/terms" className="font-medium underline underline-offset-2" style={{ color: "var(--text-2)" }}>
              our terms
            </Link>
            .
          </p>
        </section>
      </main>
    </DcSurface>
  );
}

