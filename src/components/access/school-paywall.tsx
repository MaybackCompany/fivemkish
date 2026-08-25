import Link from "next/link";
import { ArrowRight, Check, Lock } from "@/components/icons";
import { resolvePrice, resolveEnterprisePackage } from "@/lib/resolve-price";
import { minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { localePathPrefix } from "@/i18n/config";

interface SchoolPaywallProps {
  locale: string;
  /** Human name of the section they tried to open, e.g. "Templates". */
  section: string;
}

function eurMonthlyMajor(tier: "pro" | "elite"): number {
  const price = resolvePrice({ tier, currency: "EUR", interval: "monthly", seats: 1 });
  if (price.planMinor === null) {
    throw new Error(`Missing EUR monthly price for tier "${tier}"`);
  }
  return minorUnitsToMajorAmount(price.planMinor, "EUR");
}

function enterpriseBaseEurMajor(): number {
  const pkg = resolveEnterprisePackage("base", "EUR");
  if (!pkg) throw new Error("Missing Enterprise base package");
  return minorUnitsToMajorAmount(pkg.amountMinor, "EUR");
}

const LANES = [
  {
    name: "Membership",
    price: `EUR ${eurMonthlyMajor("pro")}/mo`,
    line: "Self-serve School lessons, build paths, templates, and community access.",
  },
  {
    name: "VIP",
    price: `EUR ${eurMonthlyMajor("elite")}/mo`,
    line: "Membership plus a personalized roadmap, stack recommendations, setup reviews, and launch planning.",
    featured: true,
  },
  {
    name: "Enterprise",
    price: `from EUR ${enterpriseBaseEurMajor()}`,
    line: "Scoped implementation hours for installation, configuration, planning, and handoff.",
  },
];

/**
 * Rendered in place of a members-only School section for signed-in free users.
 * Friendly, direct pitch: what this is, what unlocks it, no pressure close.
 * (The old behavior silently bounced these users to /dashboard with no pitch.)
 */
export function SchoolPaywall({ locale, section }: SchoolPaywallProps) {
  const schoolOfferHref = `${localePathPrefix(locale)}/checkout?tier=pro&billing=yearly&promo=SCHOOL15&source=school-paywall`;
  return (
    <main>
      <section className="wrap" style={{ padding: "84px 28px 96px", maxWidth: 860 }}>
        <span
          aria-hidden="true"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "var(--bg-2)",
            border: "1px solid var(--line)",
            marginBottom: 18,
          }}
        >
          <Lock size={20} strokeWidth={2} />
        </span>

        <h1 className="fqs-h" style={{ fontSize: 32, margin: "0 0 10px" }}>
          Good to have you here. This part is for members.
        </h1>
        <p style={{ color: "var(--fg-2)", maxWidth: "58ch", margin: "0 0 6px" }}>
          Real talk: {section} is where the paid material lives. The full course
          library, build paths, templates, the lot. It unlocks with any plan,
          starting at Membership.
        </p>
        <p style={{ color: "var(--fg-2)", maxWidth: "58ch", margin: "0 0 28px" }}>
          Pick your lane. SCHOOL15 takes 15% off the first monthly or annual
          Membership/VIP invoice and is verified before payment.
        </p>

        <div
          style={{
            display: "grid",
            gap: 14,
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            marginBottom: 28,
          }}
        >
          {LANES.map((lane) => (
            <div
              key={lane.name}
              style={{
                border: lane.featured ? "1px solid var(--orange)" : "1px solid var(--line)",
                borderRadius: 14,
                padding: "18px 18px 16px",
                background: "var(--bg-2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 6 }}>
                <strong style={{ fontSize: 17 }}>{lane.name}</strong>
                <span className="eyebrow">{lane.price}</span>
              </div>
              <p style={{ color: "var(--fg-2)", fontSize: 14, margin: 0 }}>{lane.line}</p>
              {lane.featured ? (
                <p
                  className="eyebrow"
                  style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" /> Best for most owners
                </p>
              ) : null}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 26 }}>
          <Link className="btn btn-primary" href={schoolOfferHref}>
            Claim the School offer <ArrowRight size={16} />
          </Link>
          <Link className="btn btn-ghost" href={`${localePathPrefix(locale)}/school`}>
            Back to the free lessons
          </Link>
        </div>

        <p style={{ color: "var(--fg-2)", maxWidth: "58ch", fontSize: 14 }}>
          Not the time yet? All good. The free lessons and the community are open,
          and they are not going anywhere. Rooting for your server either way.
          <br />
          <span style={{ color: "var(--fg-1)" }}>Kishi</span>
        </p>
      </section>
    </main>
  );
}
