"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter, useParams } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { SignInPage } from "@/components/ui/sign-in";
import { SocialButtons } from "@/components/auth/AuthForms";
import { CheckoutPaymentForm, type PaymentUiState } from "@/components/checkout/CheckoutPaymentForm";
import {
  DeferredTierCheckout,
  type IntentOutcome,
} from "@/components/checkout/DeferredTierCheckout";
import {
  ADDONS_BY_PATH,
  SCRIPT_BUILD_ADDONS,
  UNIVERSAL_ADDONS,
  type OrderBumpProduct,
} from "@/components/checkout/checkout-addons";
import {
  CheckoutSummaryCard,
  buildRenewalNote,
} from "@/components/checkout/CheckoutSummaryCard";
import { OrderBumpCard } from "@/components/checkout/OrderBumpCard";
import {
  CheckoutRailUpsells,
  type RailUpsellItem,
} from "@/components/checkout/CheckoutRailUpsells";
import {
  MobileCheckoutBar,
  type CheckoutLineItem,
} from "@/components/checkout/MobileCheckoutBar";
import { CheckoutStepDots } from "@/components/checkout/CheckoutStepDots";
import { CheckoutStepBanner } from "@/components/checkout/CheckoutSteps";
import { CheckoutProofBlock } from "@/components/checkout/CheckoutProofBlock";
import { useCart, membershipBillingLabel, loadCart } from "@/lib/cart-store";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { SHIP_IT_GUARANTEE } from "@/components/landing-v2/data";
import { hourPackage, HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { isTier1Currency, type Tier1Currency } from "@/i18n/config";
import { formatMinorUnits, seatPriceMinor, PRICING, localizedAddonMinor } from "@/lib/pricing-matrix";
import { approxConvertMinor, canApprox } from "@/lib/fx-approx";
import { IconBolt, IconSeats } from "@/components/checkout/cov3-icons";
import { useCurrency } from "@/providers/CurrencyProvider";
import { trackEvent } from "@/lib/analytics";
import { opinlyAnonId } from "@/lib/opinly-pixel";
import type { Stripe as StripeJs } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import {
  Check,
  Shield,
  CreditCard,
  ArrowLeft,
  Loader2,
  AlertCircle,
  Sparkles,
  Mail,
  BadgeDollarSign,
  Globe,
  Clock,
  Users,
  Target,
  Lock,
  Sun,
  Moon,
  Minus,
  Plus,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type BillingPeriod = "monthly" | "quarterly" | "yearly" | "lifetime";
type CheckoutTierSlug = "pro" | "elite" | "enterprise";
type CheckoutPath = "server_owner" | "developer";

interface TierPricing {
  monthly: number;
  quarterly: number | null;
  yearly: number | null;
  lifetime: number | null;
}

interface CheckoutState {
  status: "loading" | "ready" | "error" | "switching";
  clientSecret: string | null;
  /** Custom Stripe PaymentElement flow (the only checkout rail). Tier subs use the
   *  deferred PaymentElement; lifetime / products / cart / enterprise hours use the
   *  upfront PaymentElement (CheckoutPaymentForm). */
  mode: "elements";
  intentType: "payment" | "setup";
  stripeLocale: string;
  /** Currency the server actually charges (pinned customers may differ from the picker). */
  chargeCurrency: string | null;
  tierName: string | null;
  tierSlug: string | null;
  tierDescription: string | null;
  features: string[];
  displayPrice: string | null;
  errorMessage: string | null;
  subtotalCents: number | null;
  discountCents: number;
  promoCode: string | null;
}

type PromoStatus =
  | { state: "idle" }
  | { state: "checking" }
  | {
      state: "applied";
      code: string;
      percentOff: number | null;
      amountOff: number | null;
      description: string;
    }
  | { state: "error"; message: string };

// ---------------------------------------------------------------------------
// Tier metadata
// ---------------------------------------------------------------------------

const TIER_DATA: Record<
  CheckoutTierSlug,
  {
    name: string;
    description: string;
    features: string[];
    downsell?: { slug: CheckoutTierSlug; name: string };
    upsell?: { slug: CheckoutTierSlug; name: string; text: string };
  }
> = {
  elite: {
    name: "Elite",
    description:
      "Everything in Builder plus expert eyes on your actual server: a kickoff roadmap call, a personalized roadmap and Server X-Ray, a private ticket lane to the team, member store pricing at 10% off, 15% off Quasar Store scripts, and monthly cohorts.",
    features: [
      "Everything in Builder",
      "Kickoff roadmap call plus your personalized roadmap",
      "Server X-Ray audit of your build, day one",
      "Private ticket lane, priority answers from the team",
      "15% off Quasar Store scripts, code in Discord",
      "Member pricing in our store: 10% off every add-on",
      "Monthly cohorts, private events, replay library",
      "1 month free VPS hosting via our partner Goodleaf",
    ],
    downsell: {
      slug: "pro",
      name: "Builder",
    },
    upsell: {
      slug: "enterprise",
      name: "Enterprise",
      text: "Want our team to build it with you instead of guiding?",
    },
  },
  pro: {
    name: "Builder",
    description:
      "150+ lessons and videos, the ordered build path, and a Dev Help channel where our developers answer you, plus the operator community and members-only Store pricing.",
    features: [
      "150+ lessons and videos, idea to live server",
      "Ordered build path, your exact next steps",
      "Dev Help channel, our devs on your errors and decisions",
      "Operator community access",
      "Members-only Store pricing plus monthly giveaways",
      "Modora Discord bot, 3 months",
    ],
    upsell: {
      slug: "elite",
      name: "Elite",
      text: "Want a personalized roadmap, a Server X-Ray, and priority operator support?",
    },
  },
  enterprise: {
    name: "Enterprise",
    description: "Done-with-you: our senior operators build your server with you, install, configure, brand, and launch, and you own all of it.",
    features: [
      "Everything in Elite, plus:",
      "We install your scripts, maps, cars and guns",
      "Full configuration on your server",
      "Server X-Ray audit plus Discord setup",
      "Kickoff call, weekly follow-ups, private team group",
      "30 days of operator support after handoff",
    ],
    downsell: {
      slug: "elite",
      name: "Elite",
    },
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CHECKOUT_TIERS = ["pro", "elite", "enterprise"] as const;
const VALID_TIERS = new Set<CheckoutTierSlug>(CHECKOUT_TIERS);

// Short outcome hint per package (mirrors the landing). Keyed by the internal
// package key: 8 = Server Base, 24 = Branded Launch, 50 = Custom Build.
const ENT_HOURS_STAGE: Record<number, string> = {
  8: "Get live. We install your stack and hand you the launch plan.",
  24: "Get players. Branding, Discord, player funnel and growth plan.",
  50: "Stand out. Full build plus one custom script, yours to keep.",
};

function isCheckoutTierSlug(value: string | null | undefined): value is CheckoutTierSlug {
  return value != null && VALID_TIERS.has(value as CheckoutTierSlug);
}

// Currency is required on purpose: every amount on this surface is in the
// buyer's resolved display currency, never an assumed USD.
function formatMoney(amountMinor: number, currency: string): string {
  return formatMinorUnits(amountMinor, currency);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Canonical guarantee caption for the pay button, rendered VERBATIM from the
// single source of truth (SHIP_IT_GUARANTEE in landing-v2/data.ts). Builder is
// a tier promise (full library, cancel anytime); Elite + Enterprise get the
// hands-on "we keep going until you're live" guarantee. No cash-refund wording.
function guaranteeCaption(tier: CheckoutTierSlug): string {
  return tier === "pro"
    ? SHIP_IT_GUARANTEE.builder_promise
    : `${SHIP_IT_GUARANTEE.name}. ${SHIP_IT_GUARANTEE.hands_on}`;
}

// Localized price (minor units) for an enterprise dev-hours package in the
// buyer's display currency. Mirrors the landing card: each field is a curated
// Stripe currency_option, so the shown amount equals what's charged. Non-tier1
// display currencies fall back to USD.
function hoursPackageMinor(
  pkg: { usdMinor: number; eurMinor: number; gbpMinor: number; aedMinor: number },
  currency: string,
): number {
  switch (currency) {
    case "EUR":
      return pkg.eurMinor;
    case "GBP":
      return pkg.gbpMinor;
    case "AED":
      return pkg.aedMinor;
    default:
      return pkg.usdMinor;
  }
}

function getTierPricing(
  tier: CheckoutTierSlug,
  currency: Tier1Currency,
): TierPricing {
  const tierPricing = PRICING[tier];
  return {
    monthly: tierPricing.monthly[currency],
    quarterly: tierPricing.quarterly?.[currency] ?? null,
    yearly: tierPricing.yearly[currency],
    lifetime: tierPricing.lifetime?.[currency] ?? null,
  };
}

function getTierMonthlyPrice(
  tier: CheckoutTierSlug,
  currency: Tier1Currency,
): number {
  return PRICING[tier].monthly[currency];
}

function billingChargeCents(
  pricing: TierPricing,
  billing: BillingPeriod,
): number {
  switch (billing) {
    case "monthly":
      return pricing.monthly;
    case "quarterly":
      return pricing.quarterly ?? pricing.monthly;
    case "yearly":
      return pricing.yearly ?? pricing.monthly;
    case "lifetime":
      return pricing.lifetime ?? pricing.monthly;
  }
}


function getBillingOptions(pricing: TierPricing, currency: Tier1Currency) {
  const options: {
    period: BillingPeriod;
    label: string;
    perMonth: string;
    suffix: string | null;
    detail: string | null;
    badge: string | null;
    savings: string | null;
  }[] = [
    {
      period: "monthly",
      label: "Monthly",
      perMonth: formatMoney(pricing.monthly, currency),
      suffix: "/mo",
      detail: null,
      badge: null,
      savings: null,
    },
  ];

  // Quarterly is intentionally hidden from the selector, decoy-pricing research
  // and our own data show a 4-option stack suppresses yearly conversion. The
  // billing period is still accepted if a legacy URL passes ?billing=quarterly.

  if (pricing.yearly != null) {
    const perMonth = Math.round(pricing.yearly / 12);
    const pct = Math.round(((pricing.monthly * 12 - pricing.yearly) / (pricing.monthly * 12)) * 100);
    options.push({
      period: "yearly",
      label: "Yearly",
      perMonth: formatMoney(pricing.yearly, currency),
      suffix: "/year",
      detail: `\u2248 ${formatMoney(perMonth, currency)}/mo`,
      badge: pct > 0 ? `Save ${pct}%` : null,
      savings: null,
    });
  }

  if (pricing.lifetime != null) {
    options.push({
      period: "lifetime",
      label: "Lifetime",
      perMonth: formatMoney(pricing.lifetime, currency),
      suffix: null,
      detail: "One payment, access forever",
      badge: "Best value",
      savings: null,
    });
  }

  return options;
}

// ---------------------------------------------------------------------------
// Two-Step Checkout
// ---------------------------------------------------------------------------

// Local cache of the buyer's lead info so returning visitors aren't forced
// back through the email step. The email is ALSO persisted server-side by the
// abandoned-cart API (Prisma/MariaDB), this key is purely a UX convenience to
// prefill fields and skip step 1 on a return visit.
const CHECKOUT_LEAD_KEY = "qa_checkout_lead";

// id of the Stripe payment <form>; the mobile sticky bar submits it from
// outside via the native `form` attribute (one logical pay control).
const PAY_FORM_ID = "co-pay-form";

// Singleton Stripe.js instance for retrievePaymentIntent only (combo leg-2's
// 3DS-redirect reconciliation below). Mirrors CheckoutPaymentForm's loader —
// a second loadStripe() call for the same key is a no-op cache hit, not a
// duplicate script tag.
let comboRetrieveStripePromise: Promise<StripeJs | null> | null = null;
function getStripeForRetrieve(): Promise<StripeJs | null> {
  if (!comboRetrieveStripePromise) {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    comboRetrieveStripePromise = key ? loadStripe(key) : Promise.resolve(null);
  }
  return comboRetrieveStripePromise;
}

interface SavedLead {
  email?: string;
  path?: CheckoutPath;
  captured?: boolean;
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  // Auth session, payment (billing/intent) requires a signed-in user, so the
  // email step can only be skipped for someone who is actually authenticated.
  const { data: authSession, status: authStatus } = useSession();
  const isAuthed = authStatus === "authenticated" && Boolean(authSession?.user?.id);
  const { currency, setCurrency } = useCurrency();

  // URL params, validated against allowlists to prevent open redirect
  const VALID_BILLINGS = new Set<BillingPeriod>(["monthly", "quarterly", "yearly", "lifetime"]);
  const VALID_PATHS = new Set<CheckoutPath>(["server_owner", "developer"]);

  const routeParams = useParams<{ locale?: string }>();
  const pageLocale = routeParams?.locale ?? "en";
  const rawTier = searchParams.get("tier") ?? searchParams.get("plan") ?? "elite";
  const rawBilling = searchParams.get("billing") ?? "yearly";
  const rawPath = searchParams.get("path") ?? "server_owner";

  const initialTier: CheckoutTierSlug = isCheckoutTierSlug(rawTier)
    ? rawTier
    : "elite";
  // Quarterly is accepted from legacy URLs but coerced to yearly so the UI
  // selector (which hides quarterly) stays consistent with the active billing.
  const coercedBilling: BillingPeriod = VALID_BILLINGS.has(rawBilling as BillingPeriod)
    ? (rawBilling as BillingPeriod)
    : "yearly";
  const initialBilling: BillingPeriod =
    coercedBilling === "quarterly" ? "yearly" : coercedBilling;
  // Legacy "entrepreneur" URLs coerce to "developer" (Tebex monetization is now a Script Creator module).
  const normalizedRawPath = rawPath === "entrepreneur" ? "developer" : rawPath;
  const initialPath: CheckoutPath = VALID_PATHS.has(normalizedRawPath as CheckoutPath)
    ? (normalizedRawPath as CheckoutPath)
    : "server_owner";
  const productId = searchParams.get("productId");
  const intakeId = searchParams.get("intakeId");
  const leadUpsellToken = searchParams.get("leadUpsellToken");
  const hoursParam = searchParams.get("hours");
  const isProductCheckout = Boolean(productId);
  // Multi-item cart checkout (?cart=id1:2,id3:1). Routes to /api/billing/cart-checkout,
  // which sums one-time products + applies the volume discount server-side and
  // returns a single PaymentIntent for the same Elements form as product checkout.
  const cartParam = searchParams.get("cart");
  const isCartCheckout = !isProductCheckout && Boolean(cartParam);
  // Combo basket checkout (docs/DECISIONS.md "Marketplace" basket-scope lock):
  // a membership was added to the basket alongside one-time items. Stripe
  // can't mix a subscription and a one-time PaymentIntent, so this rides as
  // TWO coordinated legs — leg 1 is the existing cart flow below (unchanged),
  // leg 2 is the existing tier-subscription flow further down this file
  // (unchanged), reached via a returnUrl swap on leg-1 success. `leg=2` in the
  // URL marks a mount that's already past leg 1.
  const isComboCheckout = isCartCheckout && Boolean(searchParams.get("tier"));
  const isComboLegTwo = !isCartCheckout && !isProductCheckout && searchParams.get("leg") === "2";
  // Set when a leg-1 3DS-redirect payment failed (F4) — retry sends the buyer
  // back here with this flag so a visible error renders above the retry form.
  const comboLeg1PaymentError = searchParams.get("paymentError") === "1";
  const { clear: clearBasketProductLines } = useCart();
  const handleComboLeg1Success = useCallback(() => {
    // Leg 1 (one-time items) is paid — drop the product lines so re-entering
    // this URL never re-attempts the same PaymentIntent; the membership line
    // is preserved for leg 2 by cart-store's persist() contract. Only fires on
    // the inline (non-3DS-redirect) success path — a redirect flow bypasses
    // this callback and simply lands on leg 2 with the cart param already
    // dropped from the URL (see returnUrl below), which still renders leg 2
    // correctly even if localStorage wasn't cleared.
    clearBasketProductLines();
    trackEvent("checkout_leg_completed", { leg: 1 });
  }, [clearBasketProductLines]);
  const cartItems = useMemo(() => {
    if (!cartParam) return [] as { productId: string; qty: number }[];
    // Format is id:qty,id:qty — ':' separator (Prisma cuids are [a-z0-9], so an
    // 'x' delimiter would split inside the id). Split on the first ':' only.
    return cartParam
      .split(",")
      .map((seg) => {
        const i = seg.indexOf(":");
        const id = i === -1 ? seg : seg.slice(0, i);
        const q = i === -1 ? "1" : seg.slice(i + 1);
        return { productId: id, qty: Math.max(1, Math.floor(Number(q) || 1)) };
      })
      .filter((i) => i.productId);
  }, [cartParam]);

  // State
  const isEnterprise = initialTier === "enterprise";
  // R11: enterprise dev-hours only charge in {USD,EUR,GBP,AED} (AED is the base
  // fallback). For a tier-1 currency the picker does NOT list (CAD/AUD/BRL/MXN/
  // INR/PLN/MAD/UAH/HUF), the geo currency would print the right number with the
  // WRONG symbol, then the Pay button flips to the charged currency — reading as
  // bait-and-switch. Coerce to a supported currency so shown == charged from the
  // first paint. (Do NOT PPP-localize without matching Stripe currency_options.)
  const ENTERPRISE_DISPLAY_CURRENCIES: readonly Tier1Currency[] = ["USD", "EUR", "GBP", "AED"];
  // The buyer's chosen (geo / picker) currency. `displayCurrency` below may
  // override this to the pinned charge currency for returning customers.
  const pickedCurrency: Tier1Currency = isEnterprise
    ? isTier1Currency(currency) && ENTERPRISE_DISPLAY_CURRENCIES.includes(currency)
      ? currency
      : "USD"
    : isTier1Currency(currency)
      ? currency
      : "USD";
  // Selected dev-hours package for enterprise (8/16/24/40/50). Seeded from the
  // URL when present, default 8h. The buyer can change it in the plan panel.
  // Coerce any out-of-range / legacy ?hours= (e.g. an old 16h or 40h link) to a
  // real package key so display and charge always agree on a valid package.
  const seededHours = Number(hoursParam);
  const [entHours, setEntHours] = useState<number>(
    HOUR_PACKAGES.some((p) => p.hours === seededHours) ? seededHours : 8,
  );
  const effectiveHours = isEnterprise ? entHours : null;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  // Enterprise intake fields
  const [intakeGoals, setIntakeGoals] = useState("");
  const [intakeLanguage, setIntakeLanguage] = useState("");
  const [intakeTimezone, setIntakeTimezone] = useState("");
  const [intakeAvaila…22195 tokens truncated…your order…
                          </div>
                        </div>
                        <div className="pointer-events-none opacity-40">
                          <CheckoutPaymentForm
                            clientSecret={checkoutState.clientSecret}
                            intentType={checkoutState.intentType}
                            returnUrl={returnUrl}
                            stripeLocale={checkoutState.stripeLocale}
                            submitLabel={
                              checkoutState.intentType === "setup"
                                ? "Start your free trial"
                                : checkoutState.displayPrice
                                  ? `Pay ${checkoutState.displayPrice}`
                                  : "Complete secure payment"
                            }
                          />
                        </div>
                      </div>
                    )}

                    {!isInlineDeferred && checkoutState.status === "ready" && checkoutState.clientSecret && (
                      <CheckoutPaymentForm
                        clientSecret={checkoutState.clientSecret}
                        intentType={checkoutState.intentType}
                        returnUrl={returnUrl}
                        stripeLocale={checkoutState.stripeLocale}
                        formId={PAY_FORM_ID}
                        onUiStateChange={handlePayUiChange}
                        showMethodStrip={
                          activeBilling === "monthly" || activeBilling === "yearly"
                        }
                        submitLabel={
                          checkoutState.intentType === "setup"
                            ? "Start your free trial"
                            : summaryBilledTodayCents > 0
                              ? `Pay ${checkoutState.displayPrice ?? formatMoney(summaryBilledTodayCents, summaryCurrency)}`
                              : "Complete secure payment"
                        }
                        submitCaption={
                          checkoutState.intentType === "setup"
                            ? "No charge today. Cancel anytime before your trial ends."
                            : guaranteeCaption(activeTier)
                        }
                      />
                    )}
                  </div>

                  {/* Sticky-bar sentinel: while this is on screen the bottom
                      pay bar stays hidden so the primary CTA never doubles. */}
                  <div id="cv-pay-sentinel" aria-hidden="true" />

                  {/* Promo / discount code, lives below the pay button because
                      the vast majority of buyers don't have one. Surfacing it
                      above would cause hunt-for-a-code friction and drag AOV. */}
                  <div className="cv-promo">
                    <PromoCodeField
                      input={promoInput}
                      onInputChange={setPromoInput}
                      status={promoStatus}
                      onApply={handlePromoApply}
                      onRemove={handlePromoRemove}
                    />
                  </div>

                  {/* Required purchase agreement. */}
                  <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
                    By purchasing, you agree to FiveM Coach&rsquo;s{" "}
                    <Link href={`/${pageLocale}/terms`} className="underline underline-offset-2 hover:text-foreground">Terms of Service</Link>,{" "}
                    <Link href={`/${pageLocale}/privacy`} className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>,{" "}
                    <Link href={`/${pageLocale}/refund`} className="underline underline-offset-2 hover:text-foreground">Return Policy</Link>, and{" "}
                    <Link href={`/${pageLocale}/eula`} className="underline underline-offset-2 hover:text-foreground">EULA</Link>.
                  </p>
                </section>

                {/* Social proof pair */}
                <div className="cv-anim cv-d4">
                  <CheckoutProofBlock />
                </div>
              </div>

              {/* ─── RIGHT: Sticky order summary ─── */}
              <aside className="cv-rail cv-anim cv-d2">
                {(() => {
                  const isTrial = checkoutState.intentType === "setup";
                  const renewalNote = entPackage
                    ? "One-time payment. No subscription, no renewals."
                    : buildRenewalNote(
                        activeBilling,
                        summaryTierPriceCents + seatsCents,
                        isTrial,
                        summaryCurrency,
                      );
                  const totalAmount = isTrial
                    ? formatMoney(0, summaryCurrency)
                    : formatMoney(summaryBilledTodayCents, summaryCurrency);
                  const barLineItems: CheckoutLineItem[] = [
                    {
                      label: `${tierData.name}, ${capitalize(periodLabel.replace("Billed ", ""))}${seats > 1 ? ` × ${seats}` : ""}`,
                      amount: formatMoney(
                        seats > 1 ? grossSeatsCents : summaryTierPriceCents,
                        summaryCurrency,
                      ),
                    },
                    ...(seats > 1
                      ? [
                          {
                            label: `Team rate, ${extraSeats} extra ${extraSeats === 1 ? "seat" : "seats"}`,
                            amount: `-${formatMoney(seatSavingCents, summaryCurrency)}`,
                            tone: "success" as const,
                          },
                        ]
                      : []),
                    ...selectedAddons.map((a) => ({
                      label: `+ ${a.title}`,
                      amount: formatMoney(localizedAddonMinor(a.price, summaryCurrency), summaryCurrency),
                    })),
                    ...(appliedPromoCode && summaryDiscountCents > 0
                      ? [
                          {
                            label: `Promo (${appliedPromoCode})`,
                            amount: `-${formatMoney(summaryDiscountCents, summaryCurrency)}`,
                            tone: "success" as const,
                          },
                        ]
                      : []),
                  ];
                  return (
                    <>
                      <CheckoutSummaryCard
                        tierName={tierData.name}
                        tierDescription={tierData.description}
                        features={tierData.features}
                        tierPriceCents={summaryTierPriceCents}
                        addons={selectedAddons}
                        billedTodayCents={summaryBilledTodayCents}
                        isTrial={isTrial}
                        periodLabel={periodLabel}
                        listPriceCents={summaryListPriceCents}
                        promoCode={appliedPromoCode}
                        discountCents={summaryDiscountCents}
                        renewalNote={renewalNote}
                        currency={summaryCurrency}
                        currencyLocked={isCurrencyPinned}
                        approxLine={summaryApproxLine}
                        seats={seats}
                        seatSavingCents={seatSavingCents}
                        grossSeatsCents={grossSeatsCents}
                      />

                      {/* Sticky pay bar (all viewports): appears once the
                          in-flow pay button scrolls off screen. */}
                      <MobileCheckoutBar
                        totalLabel={isTrial ? "Due today" : "Total due today"}
                        totalAmount={totalAmount}
                        lineItems={barLineItems}
                        renewalNote={renewalNote}
                        guaranteeNote={`${SHIP_IT_GUARANTEE.name}. ${SHIP_IT_GUARANTEE.hands_on}`}
                        payFormId={PAY_FORM_ID}
                        method="card"
                        payReady={checkoutState.status === "ready" && payUi.ready}
                        paySubmitting={payUi.submitting}
                        ctaLabel={isTrial ? "Start free trial" : `Pay ${totalAmount}`}
                        away={payInView}
                      />
                    </>
                  );
                })()}

                {/* Real, server-priced add-ons (1-on-1 calls + path kit). Quiet
                    toggle rows below the summary — they drive the same
                    checkedAddons set as the in-cart bump, so the summary, the
                    charge, and orderBumpProductIds stay in sync. */}
                <CheckoutRailUpsells
                  items={railUpsellItems}
                  disabled={checkoutState.status === "switching"}
                  onToggle={handleBumpToggle}
                />

                {/* Single quiet ascension upsell, tier-dependent (ThriveCart-
                    minimal: one offer, never competing with Pay). */}
                {activeTier === "pro" && tierData.upsell && (
                  <button
                    type="button"
                    onClick={() => handleTierSwitch(tierData.upsell!.slug)}
                    className="cv-upsell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="cv-upsell-body">
                      <span className="cv-upsell-title">{tierData.upsell.text}</span>
                      <span className="cv-upsell-desc">
                        Upgrade to {tierData.upsell.name}, from{" "}
                        {formatMoney(
                          getTierMonthlyPrice(tierData.upsell.slug, displayCurrency),
                          displayCurrency,
                        )}
                        /mo
                      </span>
                    </span>
                    <CtaIndicator className="shrink-0 text-accent" />
                  </button>
                )}
              </aside>
            </div>
          );
        })()}
      </main>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared components
// ---------------------------------------------------------------------------

function CheckoutHeader({
  backHref,
  backLabel,
}: {
  backHref: string;
  backLabel: string;
}) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href={backHref}
          className="flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </Link>
        <span className="flex items-center gap-2 text-[13px] font-semibold font-display text-foreground">
          <Image
            src="/logos/logoazul.webp"
            alt=""
            width={22}
            height={22}
            className="h-[22px] w-[22px] rounded-md object-contain"
          />
          FiveM Coach by Quasar
        </span>
      </div>
    </header>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="mb-4 h-8 w-8 animate-spin text-accent" />
      <p className="text-[13px] text-muted-foreground">Preparing your checkout...</p>
    </div>
  );
}

function ErrorCard({
  message,
  backHref,
  dashboardHref,
}: {
  message: string | null;
  backHref: string;
  /** When set, offer a Dashboard CTA so an error is never a pure dead-end. */
  dashboardHref?: string;
}) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
      <AlertCircle className="mx-auto mb-4 h-10 w-10 text-destructive/60" />
      <h2 className="text-[16px] font-bold text-foreground mb-2">
        Checkout unavailable
      </h2>
      <p className="text-[13px] text-muted-foreground mb-6">{message}</p>
      <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href={backHref}
          className="inline-block rounded-lg bg-primary px-5 py-2.5 text-[13px] font-medium text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Go back
        </Link>
        {dashboardHref && (
          <Link
            href={dashboardHref}
            className="inline-block rounded-lg border border-border px-5 py-2.5 text-[13px] font-medium text-foreground hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Go to dashboard
          </Link>
        )}
      </div>
    </div>
  );
}


// ---------------------------------------------------------------------------
// PromoCodeField, collapsible discount entry
//
// Placement note: rendered *below* the pay button, not above. Code fields
// above the fold trigger "hunt for a code" behaviour that tanks conversion -
// roughly 55% of buyers abandon to google a coupon when the input sits on top.
// Keeping it secondary protects the default price anchor while still giving
// affiliates and promo partners a working surface.
// ---------------------------------------------------------------------------

function PromoCodeField({
  input,
  onInputChange,
  status,
  onApply,
  onRemove,
}: {
  input: string;
  onInputChange: (value: string) => void;
  status: PromoStatus;
  onApply: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(status.state === "applied");

  const isChecking = status.state === "checking";
  const isApplied = status.state === "applied";

  if (isApplied) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-lg border border-success/25 bg-success/[0.04] px-3.5 py-2.5">
        <div className="flex items-start gap-2 min-w-0">
          <BadgeDollarSign
            className="mt-0.5 h-4 w-4 shrink-0 text-success"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-foreground">
              {status.code} applied
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {status.description}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Remove
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
      >
        <BadgeDollarSign
          className="h-3.5 w-3.5 text-muted-foreground/70 group-hover:text-foreground"
          strokeWidth={2.25}
          aria-hidden="true"
        />
        Have a promo code?
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <label
        htmlFor="promo-code"
        className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground"
      >
        <BadgeDollarSign
          className="h-3.5 w-3.5"
          strokeWidth={2.25}
          aria-hidden="true"
        />
        Promo or affiliate code
      </label>
      <div className="flex items-stretch gap-2">
        <input
          id="promo-code"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onApply();
            }
          }}
          placeholder="e.g. BUILDER20"
          className="flex-1 min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          disabled={isChecking}
        />
        <button
          type="button"
          onClick={onApply}
          disabled={isChecking || !input.trim()}
          className="shrink-0 rounded-lg bg-primary px-4 text-[12px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isChecking ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            "Apply"
          )}
        </button>
      </div>
      {status.state === "error" && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-[11px] text-destructive"
        >
          <AlertCircle
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={2.25}
            aria-hidden="true"
          />
          {status.message}
        </p>
      )}
    </div>
  );
}

function TrustSignals({
  className = "",
  isSubscription = false,
}: {
  className?: string;
  /** "Cancel anytime" only makes sense when something recurs — never for a
   *  one-time product/cart/combo-leg-1 purchase, nothing is cancelable there. */
  isSubscription?: boolean;
}) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
        <Shield className="mt-0.5 h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold text-foreground">{SHIP_IT_GUARANTEE.name}.</strong>{" "}
          {SHIP_IT_GUARANTEE.hands_on}
        </span>
      </div>
      {isSubscription && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Check className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
          Cancel anytime
        </div>
      )}
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <CreditCard className="h-3.5 w-3.5 text-success shrink-0" aria-hidden="true" />
        Secure checkout via Stripe
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page wrapper
// ---------------------------------------------------------------------------

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <LoadingState size="panel" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}

