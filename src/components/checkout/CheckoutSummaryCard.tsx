import Image from "next/image";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { SHIP_IT_GUARANTEE } from "@/components/landing-v2/data";
import { FEATURE_ICONS } from "./cov3-icons";
import type { OrderBumpProduct } from "./checkout-addons";
import { localizedAddonMinor } from "@/lib/pricing-matrix";

// Sticky order summary, checkout v3 skin: YOUR ORDER eyebrow, tier title,
// distinct feature icons, line items (plan × seats, team rate, bumps, promo,
// you-save), total + renewal, and the guarantee seal. All money is in the
// CHARGE currency (the caller re-derives it when Stripe pins a returning
// customer to a different currency than the display picker).

export type CheckoutBillingPeriod = "monthly" | "quarterly" | "yearly" | "lifetime";

function renewalDateLabel(billing: CheckoutBillingPeriod): string {
  const d = new Date();
  if (billing === "yearly") d.setFullYear(d.getFullYear() + 1);
  else if (billing === "quarterly") d.setMonth(d.getMonth() + 3);
  else d.setMonth(d.getMonth() + 1);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function buildRenewalNote(
  billing: CheckoutBillingPeriod,
  priceCents: number,
  isTrial: boolean,
  currency: string,
): string {
  if (isTrial) {
    return `No charge today. Then ${formatMinorUnits(priceCents, currency)} when your trial ends.`;
  }
  switch (billing) {
    case "monthly":
      return `Renews at ${formatMinorUnits(priceCents, currency)}/month on ${renewalDateLabel(billing)}. Cancel anytime from your dashboard.`;
    case "quarterly":
      return `Renews at ${formatMinorUnits(priceCents, currency)} every 3 months, next on ${renewalDateLabel(billing)}. Cancel anytime.`;
    case "yearly":
      return `Renews at ${formatMinorUnits(priceCents, currency)}/year on ${renewalDateLabel(billing)}. Cancel anytime from your dashboard.`;
    case "lifetime":
      return "One-time payment. No renewals, ever.";
  }
}

export interface CheckoutSummaryCardProps {
  tierName: string;
  tierDescription: string;
  features: string[];
  tierPriceCents: number;
  addons: OrderBumpProduct[];
  billedTodayCents: number;
  isTrial: boolean;
  periodLabel: string;
  listPriceCents: number | null;
  promoCode: string | null;
  discountCents: number;
  renewalNote: string;
  currency: string;
  /** True when Stripe pinned the charge currency away from the display pick. */
  currencyLocked?: boolean;
  /** Approximate "≈ X in EUR" preview line for pinned customers (display only). */
  approxLine?: string | null;
  /** Total seats (1 = solo). */
  seats?: number;
  /** Team-rate saving for the extra seats, charge currency minor units. */
  seatSavingCents?: number;
  /** Plan price × seats before the team rate, charge currency minor units. */
  grossSeatsCents?: number;
}

export function CheckoutSummaryCard({
  tierName,
  tierDescription,
  features,
  tierPriceCents,
  addons,
  billedTodayCents,
  isTrial,
  periodLabel,
  listPriceCents,
  promoCode,
  discountCents,
  renewalNote,
  currency,
  currencyLocked = false,
  approxLine = null,
  seats = 1,
  seatSavingCents = 0,
  grossSeatsCents = 0,
}: CheckoutSummaryCardProps) {
  const fmt = (cents: number) => formatMinorUnits(cents, currency);
  const extraSeats = Math.max(0, seats - 1);
  const periodShort = periodLabel.replace("Billed ", "");
  const planLineLabel = `${tierName}, ${periodShort.charAt(0).toUpperCase()}${periodShort.slice(1)}${seats > 1 ? ` × ${seats}` : ""}`;
  const planLineAmount = seats > 1 ? grossSeatsCents : tierPriceCents;
  const youSave =
    listPriceCents && listPriceCents > tierPriceCents
      ? listPriceCents - tierPriceCents
      : 0;

  return (
    <div className="cv-card">
      <div className="cv-summary-head">
        <div className="min-w-0">
          <div className="cv-eyebrow">Your order</div>
          <div className="cv-summary-tier">{tierName} Membership</div>
          <p className="cv-summary-desc">{tierDescription}</p>
        </div>
        <span className="cv-mark" aria-hidden="true">
          <Image
            src="/logos/logoazul.webp"
            alt=""
            width={40}
            height={40}
            className="h-full w-full object-contain"
          />
        </span>
      </div>

      <div className="cv-included">
        <ul role="list">
          {features.slice(0, 5).map((f, i) => {
            const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
            return (
              <li key={f}>
                <span className="cv-feat-ico">
                  <Icon />
                </span>
                <span>{f}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="cv-lines">
        <div className="cv-line">
          <span>{planLineLabel}</span>
          <span className="cv-amount">{fmt(planLineAmount)}</span>
        </div>

        {extraSeats > 0 && seatSavingCents > 0 && (
          <div className="cv-line is-positive">
            <span>
              Team rate, {extraSeats} extra {extraSeats === 1 ? "seat" : "seats"}
            </span>
            <span className="cv-amount">-{fmt(seatSavingCents)}</span>
          </div>
        )}

        {addons.map((a) => (
          <div key={a.id} className="cv-line">
            <span>{a.title}</span>
            <span className="cv-amount">{fmt(localizedAddonMinor(a.price, currency))}</span>
          </div>
        ))}

        {promoCode && discountCents > 0 && (
          <div className="cv-line is-positive">
            <span>Promo {promoCode}</span>
            <span className="cv-amount">-{fmt(discountCents)}</span>
          </div>
        )}

        {youSave > 0 && (
          <div className="cv-line is-positive">
            <span>You save vs monthly</span>
            <span className="cv-amount">{fmt(youSave)}</span>
          </div>
        )}
      </div>

      <div className="cv-total-row">
        <div>
          <div className="cv-total-label">{isTrial ? "Due today" : "Total due today"}</div>
          <div className="cv-total-currency">
            {currency.toUpperCase()}
            {currencyLocked ? " · locked" : ""}
          </div>
        </div>
        <p className="cv-total-amount" aria-live="polite">
          {isTrial ? fmt(0) : fmt(billedTodayCents)}
        </p>
      </div>
      {approxLine && (
        <p className="cv-approx" aria-live="polite">{approxLine}</p>
      )}
      <p className="cv-renewal">{renewalNote}</p>

      <div className="cv-guarantee">
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.6 L13.2 3.6 V7.6 C13.2 11 11 13.4 8 14.4 C5 13.4 2.8 11 2.8 7.6 V3.6 Z"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M5.7 7.9 L7.4 9.6 L10.4 6.2"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>
          <strong>{SHIP_IT_GUARANTEE.name}</strong>
          {SHIP_IT_GUARANTEE.hands_on}
        </span>
      </div>
    </div>
  );
}

