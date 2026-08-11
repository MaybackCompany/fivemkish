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
  const [intakeAvailability, setIntakeAvailability] = useState("");
  const [intakeTeamSize, setIntakeTeamSize] = useState("");
  const [intakeProject, setIntakeProject] = useState("");
  const [intakeSubmitting, setIntakeSubmitting] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  // Authed buyer whose User.email is empty (OAuth signup with no provider email).
  // The guest step-1 capture is auto-skipped for authed users, so we surface a
  // small inline billing-email prompt in the payment column instead.
  const [needsEmail, setNeedsEmail] = useState(false);
  // Gates the first paint until we've read localStorage, so a returning buyer
  // jumps straight to payment instead of flashing the email step.
  const [leadHydrated, setLeadHydrated] = useState(false);

  const [activeTier, setActiveTier] = useState<CheckoutTierSlug>(initialTier);
  const [activeBilling, setActiveBilling] = useState<BillingPeriod>(initialBilling);
  const [activePath, setActivePath] = useState<CheckoutPath>(initialPath);
  // Inline DEFERRED path (the DEFAULT for recurring subs): the PaymentElement
  // mounts in deferred mode and the subscription is created only on the Pay click
  // (createDeferredIntent), so browsing/changing billing/promo never mints a
  // throwaway subscription. Lifetime stays on the upfront flow (it's a one-off
  // PaymentIntent, not a subscription — no dup-spawn class).
  const isInlineDeferred =
    !isCartCheckout &&
    !isProductCheckout &&
    !hoursParam &&
    activeTier !== "enterprise" &&
    activeBilling !== "lifetime";
  // Addons are deferred to the post-purchase /checkout/upsell page, one-click
  // bumps convert higher after the buyer crosses the "pay" threshold. Keeping
  // state plumbing here so a legacy `orderBumpProductIds` URL still flows.
  const [checkedAddons, setCheckedAddons] = useState<Set<string>>(new Set());
  const promoParam = searchParams.get("code") ?? searchParams.get("promo") ?? "";
  const [promoInput, setPromoInput] = useState(promoParam.toUpperCase());
  const [promoStatus, setPromoStatus] = useState<PromoStatus>({ state: "idle" });
  // Mirrored ready/submitting state of the Stripe form so the mobile sticky
  // CTA (outside the form) stays one logical control with the in-form button.
  const [payUi, setPayUi] = useState<PaymentUiState>({ ready: false, submitting: false });
  const handlePayUiChange = useCallback((s: PaymentUiState) => setPayUi(s), []);
  const [checkoutState, setCheckoutState] = useState<CheckoutState>({
    status: "loading",
    clientSecret: null,
    mode: "elements",
    intentType: "payment",
    stripeLocale: "auto",
    tierName: null,
    tierSlug: null,
    tierDescription: null,
    features: [],
    displayPrice: null,
    errorMessage: null,
    subtotalCents: null,
    discountCents: 0,
    promoCode: null,
    chargeCurrency: null,
  });

  // Currency lock: Stripe fixes a returning customer to ONE charge currency at
  // their first purchase. When the server reports a pinned currency that differs
  // from the buyer's pick, render the WHOLE surface (cards, picker, summary) in
  // the pinned one so shown == charged — otherwise the cards show e.g. EUR while
  // the total is locked to USD, the picker looks changeable, and the charge
  // never moves ("currency won't change"). `pickedCurrency` still drives pin
  // detection + the picker's disabled state.
  const pinnedCurrency: Tier1Currency | null =
    checkoutState.chargeCurrency && isTier1Currency(checkoutState.chargeCurrency)
      ? checkoutState.chargeCurrency
      : null;
  const isCurrencyPinned = pinnedCurrency != null && pinnedCurrency !== pickedCurrency;
  const displayCurrency: Tier1Currency =
    isCurrencyPinned && pinnedCurrency ? pinnedCurrency : pickedCurrency;
  // Pinned customers cannot change the charge currency (Stripe locks it to their
  // account), but they can PREVIEW the total in USD/EUR/GBP. Display only, never
  // charges — the charge stays the pinned currency.
  const [previewCurrency, setPreviewCurrency] = useState<Tier1Currency | null>(null);

  // Team seats (v3): 1 = solo. The ref keeps createCheckout's body in sync
  // without threading the count through every existing call site. Seed from the
  // ?seats= param so a selection made on the pricing card carries over (B2).
  const initialSeats = (() => {
    const s = Number(searchParams.get("seats"));
    return Number.isFinite(s) && s >= 1 && s <= 10 ? s : 1;
  })();
  const [seats, setSeats] = useState(initialSeats);
  const seatsRef = useRef(initialSeats);
  const changeSeats = useCallback((next: number) => {
    const clamped = Math.max(1, Math.min(10, next));
    if (clamped === seatsRef.current) return;
    seatsRef.current = clamped;
    setSeats(clamped);
  }, []);

  // v3 light/dark toggle rides the site-wide qu-theme system, so the Stripe
  // iframe (which watches <html>) re-themes itself automatically.
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);
  // P0-3: buy-path funnel entry event (fires once when checkout mounts).
  //
  // T1.10: legs/has_membership described the checkout's SHAPE but not who
  // arrived or where from, so begin_checkout could not be joined to anything
  // upstream. Without tier/path there was no way to see which plan loses people
  // at payment; without source/intakeId a checkout could not be traced back to
  // the quiz that produced it, which is the single join the 60-90 day test
  // depends on to report quiz-to-sale conversion per cohort.
  useEffect(() => {
    trackEvent("begin_checkout", {
      legs: isComboCheckout ? 2 : 1,
      has_membership: isComboCheckout || (!isCartCheckout && !isProductCheckout),
      // Normalized, not raw: rawTier is attacker-controlled URL text, and an
      // unbounded property would shatter the funnel into junk variants.
      tier: initialTier,
      path: VALID_PATHS.has(rawPath as CheckoutPath) ? rawPath : "server_owner",
      // Which surface sent them here. Null (not "direct") when absent, so a
      // missing tag is visibly missing instead of quietly becoming a category.
      source: searchParams.get("source"),
      // The join key back to IntakeResponse / PersonalizedRoadmap.
      intakeId,
      // Which one-time SKU opened this checkout. tier does this job for
      // subscriptions; without this every product checkout is the same event
      // and the X-Ray spine cannot be told apart from a dev-time pack.
      product: productId,
    });
    // Mount-only: these flags are derived from the URL this page was loaded
    // with, not from state that changes mid-session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggleTheme = useCallback(() => {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.style.colorScheme = next;
    try {
      localStorage.setItem("qu-theme", next);
    } catch {
      /* private mode */
    }
    setTheme(next);
  }, []);

  // Sticky pay bar (all viewports): visible only while the in-flow pay button
  // is OFF screen, so it never doubles the primary CTA. Plain scroll listener
  // instead of IntersectionObserver: measured on mount, scroll, and resize.
  const [payInView, setPayInView] = useState(true);
  useEffect(() => {
    const measure = () => {
      const el = document.getElementById("cv-pay-sentinel");
      if (!el) return;
      const r = el.getBoundingClientRect();
      setPayInView(r.top < window.innerHeight - 24 && r.bottom > 0);
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [checkoutState.status, step]);

  const tierData = TIER_DATA[activeTier];
  const tierPricing = getTierPricing(activeTier, displayCurrency);
  const billingOptions = getBillingOptions(tierPricing, displayCurrency);

  // allAddons is kept so the BilledTodayCard can resolve prices for any
  // `orderBumpProductIds` that flow in via URL params (legacy links). The
  // primary in-page addon picker was moved to /checkout/upsell.
  const allAddons = [
    ...(ADDONS_BY_PATH[activePath] ?? ADDONS_BY_PATH.server_owner),
    ...UNIVERSAL_ADDONS,
    ...SCRIPT_BUILD_ADDONS,
  ];

  // ---------------------------------------------------------------------------
  // Step 1: Capture email (for abandoned cart)
  // ---------------------------------------------------------------------------

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureError(null);

    if (!email.trim()) {
      setCaptureError("Please enter your email address.");
      return;
    }

    setIsCapturing(true);

    try {
      // Capture for abandoned cart tracking AND mirror into the global lead
      // inbox so every checkout email lives in /admin leads (no drip email).
      // Store carts persist the cart itself (so the cron can email a resume
      // link); subscription carts persist the tier/billing choice.
      const abandonedBody = isCartCheckout
        ? { email: email.trim(), kind: "store", cart: cartItems }
        : {
            email: email.trim(),
            tierSlug: activeTier,
            billing: activeBilling,
            path: activePath,
          };
      const leadMeta = isCartCheckout
        ? { kind: "store", cart: cartItems }
        : { tier: activeTier, billing: activeBilling, path: activePath };
      await Promise.allSettled([
        fetch("/api/abandoned-cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(abandonedBody),
        }),
        fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            source: "checkout_lead",
            leadMagnet: "",
            meta: leadMeta,
          }),
        }),
      ]);
    } catch {
      // Non-blocking, continue even if capture fails
    }

    setIsCapturing(false);
    // Remember this buyer locally so a return visit skips the email step.
    try {
      localStorage.setItem(
        CHECKOUT_LEAD_KEY,
        JSON.stringify({
          email: email.trim(),
          path: activePath,
          captured: true,
        } satisfies SavedLead),
      );
    } catch {
      // Private mode / storage disabled, non-blocking.
    }
    // Enterprise always runs the intake questionnaire (step 2) before the
    // one-time dev-hours payment (step 3), so onboarding is scoped no matter
    // which package was preselected. Other tiers go straight to payment.
    setStep(activeTier === "enterprise" ? 2 : 3);
  };

  // Hydrate saved lead on mount: prefill email/path so a returning buyer
  // never retypes. We do NOT skip the email step here, payment needs a real
  // session, and a stale localStorage flag must never drop an unauthenticated
  // visitor onto billing/intent (that was the "Unauthorized" wall).
  useEffect(() => {
    // A resume link (abandoned-cart email) carries ?email= — prefill it so a
    // returning buyer on any device skips retyping. URL wins over stale storage.
    const emailParam = searchParams.get("email");
    if (emailParam && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailParam)) {
      setEmail(emailParam);
    }
    try {
      const raw = localStorage.getItem(CHECKOUT_LEAD_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as SavedLead;
        if (!emailParam && saved.email) setEmail(saved.email);
        if (saved.path && VALID_PATHS.has(saved.path)) setActivePath(saved.path);
      }
    } catch {
      // Corrupt/blocked storage, fall back to the normal step-1 flow.
    }
    setLeadHydrated(true);
    // Mount-only: VALID_PATHS is stable for a given URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Skip the email gate ONLY for an authenticated buyer, they already have a
  // session, so billing/intent will succeed. Everyone else sees step 1 (with
  // their email prefilled) and signs in there.
  useEffect(() => {
    if (isAuthed && step === 1 && !isProductCheckout) {
      // Enterprise still routes through the intake application (step 2).
      setStep(activeTier === "enterprise" ? 2 : 3);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed]);

  // Persist edits live so navigating away and back keeps a partial entry.
  useEffect(() => {
    if (!leadHydrated) return;
    try {
      const raw = localStorage.getItem(CHECKOUT_LEAD_KEY);
      const prev = raw ? (JSON.parse(raw) as SavedLead) : {};
      localStorage.setItem(
        CHECKOUT_LEAD_KEY,
        JSON.stringify({
          ...prev,
          email: email.trim(),
          path: activePath,
        } satisfies SavedLead),
      );
    } catch {
      // Non-blocking.
    }
  }, [email, activePath, leadHydrated]);

  // Advance to step 2 only when returning from a successful OAuth flow
  // (session exists), not merely because step=2 is in the URL.
  useEffect(() => {
    if (searchParams.get("step") === "2") {
      // Verify the user actually completed OAuth by checking for a session cookie
      // or stored checkout intent, don't blindly trust the URL param.
      const intent = sessionStorage.getItem("checkout_intent");
      if (intent) {
        sessionStorage.removeItem("checkout_intent");
        setStep(activeTier === "enterprise" ? 2 : 3);
      }
    }
  }, [searchParams, activeTier]);

  // ---------------------------------------------------------------------------
  // Step 2: Create Stripe checkout session
  // ---------------------------------------------------------------------------

  const createCheckout = useCallback(
    async (
      tier: CheckoutTierSlug,
      billing: BillingPeriod,
      bumpProductIds: string[],
      promotionCode?: string | null,
      // Explicit hours override so an enterprise package switch uses the new
      // value immediately (state updates are async, the closure lags a render).
      hoursOverride?: number,
    ) => {
      // Deferred inline path: NO subscription is created here. The Pay click
      // calls createDeferredIntent instead, so billing/promo/tier changes (every
      // caller of createCheckout) never mint a throwaway subscription. The
      // PaymentElement is already mounted in deferred mode; nothing to fetch.
      //
      // Derive this from the PASSED tier/billing, not the render-closure
      // `isInlineDeferred`: a caller switching plans (handleBillingChange,
      // handleTierSwitch) runs with the closure from the PREVIOUS render, so a
      // yearly→lifetime switch would early-return on the stale `true` and never
      // mint the lifetime intent — leaving "Preparing your checkout…" spinning
      // forever. Computing from args makes the gate track the new selection.
      const argsAreInlineDeferred =
        !isCartCheckout &&
        !isProductCheckout &&
        !hoursParam &&
        tier !== "enterprise" &&
        billing !== "lifetime";
      if (argsAreInlineDeferred) return;

      setCheckoutState((prev) => ({
        ...prev,
        status: prev.clientSecret ? "switching" : "loading",
        errorMessage: null,
      }));

      try {
        // Stripe-inline only: lifetime / products / cart / enterprise hours all
        // use the upfront PaymentElement (CheckoutPaymentForm) via these intent
        // endpoints. Recurring tier subs never reach here — they're handled by the
        // deferred PaymentElement (createDeferredIntent) above.
        const endpoint = isCartCheckout
          ? "/api/billing/cart-checkout"
          : isProductCheckout
            ? "/api/billing/products/intent"
            : "/api/billing/intent";

        const guestEmail = email.trim();
        const baseBody = isCartCheckout
          ? {
              items: cartItems,
              locale: pageLocale,
              ...(promotionCode ? { promotionCode } : {}),
              ...(guestEmail ? { email: guestEmail } : {}),
            }
          : isProductCheckout
          ? {
              productId,
              locale: pageLocale,
              ...(leadUpsellToken ? { leadUpsellToken } : {}),
              ...(promotionCode ? { promotionCode } : {}),
              ...(guestEmail ? { email: guestEmail } : {}),
            }
          : {
              tierSlug: tier,
              billing,
              path: activePath,
              locale: pageLocale,
              ...(guestEmail ? { email: guestEmail } : {}),
              ...(seatsRef.current > 1 ? { seats: seatsRef.current } : {}),
              // Enterprise is always a one-time dev-hours package (default 8h),
              // even when the URL carried no ?hours=. The server keys off `hours`
              // to mint a one-time PaymentIntent instead of a subscription.
              ...(tier === "enterprise" ? { hours: hoursOverride ?? entHours } : {}),
              ...(bumpProductIds.length > 0 ? { orderBumpProductIds: bumpProductIds } : {}),
              ...(intakeId ? { intakeId } : {}),
              ...(promotionCode ? { promotionCode } : {}),
            };

        // Opinly join key: the visitor's anonymous id rides the checkout request
        // into Stripe metadata, so the webhook can attribute this purchase back
        // to the campaign that brought them in even if they never load the
        // success page. Absent when the pixel is blocked — the server call then
        // falls back to matching on the buyer's email.
        const anonId = opinlyAnonId();
        const body = { ...baseBody, ...(anonId ? { anonId } : {}) };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          // Guest checkout: 401 = email missing; 409 + account_exists = the
          // email belongs to a real account. Either way bounce to the email /
          // sign-in step instead of dead-ending on an error.
          // Authed buyer with no stored email → inline billing-email prompt in
          // the payment column (the guest step-1 capture is auto-skipped when
          // authed). account_exists here means the typed email is another
          // account's, so keep them in the prompt rather than bouncing.
          if (
            isAuthed &&
            (data.detail === "user_email_missing" || data.detail === "account_exists")
          ) {
            setNeedsEmail(true);
            setCheckoutState((prev) => ({ ...prev, status: "loading", errorMessage: null }));
            setCaptureError(
              data.detail === "account_exists"
                ? "That email is already used by another account. Try a different one."
                : "Add your billing email to complete checkout.",
            );
            return;
          }
          // Guest with no/invalid email (product + cart checkout skip step 1):
          // bounce to email capture instead of erroring. cart-checkout returns
          // 400 invalid_email; intent routes return 401/422/account_exists.
          if (
            res.status === 401 ||
            data.detail === "account_exists" ||
            data.detail === "invalid_email" ||
            data.detail === "user_email_missing"
          ) {
            setCheckoutState((prev) => ({
              ...prev,
              status: "loading",
              errorMessage: null,
            }));
            setCaptureError(
              data.detail === "account_exists"
                ? "You already have an account with this email. Please sign in to continue."
                : "Enter your email to continue to payment.",
            );
            // Product / cart guest checkout shows the email form inline off
            // captureError. Bouncing to step 1 here ping-pongs with the step-3
            // effect and re-POSTs until the 429 limit trips, burning the buyer's
            // bucket so their real attempt is rejected. Only the subscription flow
            // has a real step-1 email screen to return to.
            if (!(isProductCheckout || isCartCheckout)) setStep(1);
            return;
          }
          // Existing active subscriber: never dead-end them on the checkout error
          // card. They already own access, so send them straight to their
          // dashboard (smart redirect). Switching to a different tier is a
          // separate upgrade/downgrade flow handled in the billing portal.
          if (
            res.status === 409 &&
            (data.detail === "active_subscription" ||
              /active subscription/i.test(String(data.error ?? "")))
          ) {
            router.replace(`/${pageLocale}/dashboard`);
            return;
          }
          const primary = data.error || "Failed to create checkout session";
          const detail = data.detail ? ` (${data.detail})` : "";
          throw new Error(`${primary}${detail}`);
        }

        const data = await res.json();

        // Free grant, 100%-off promo on lifetime. Server already granted
        // access; just redirect to success and skip Stripe Elements entirely.
        if (data.free && data.redirectUrl) {
          router.replace(data.redirectUrl);
          return;
        }

        const fallbackTier = isProductCheckout || isCartCheckout ? null : TIER_DATA[tier];

        setNeedsEmail(false);
        setCheckoutState({
          status: "ready",
          clientSecret: data.clientSecret,
          mode: "elements",
          intentType: data.intentType === "setup" ? "setup" : "payment",
          stripeLocale: data.locale ?? "auto",
          tierName: fallbackTier?.name ?? data.tierName ?? data.productTitle ?? tierData.name,
          tierSlug: data.tierSlug ?? data.productSlug ?? tier,
          tierDescription:
            fallbackTier?.description ?? data.tierDescription ?? data.productDescription ?? tierData.description,
          features: fallbackTier?.features ?? (data.features?.length ? data.features : tierData.features),
          displayPrice: data.displayPrice ?? null,
          chargeCurrency: typeof data.currency === "string" ? data.currency.toUpperCase() : null,
          errorMessage: null,
          subtotalCents:
            typeof data.subtotal === "number" ? data.subtotal : null,
          discountCents:
            typeof data.discountAmount === "number" ? data.discountAmount : 0,
          promoCode: data.promo?.code ?? null,
        });
      } catch (e) {
        setCheckoutState((prev) => ({
          ...prev,
          status: "error",
          errorMessage:
            e instanceof Error ? e.message : "Something went wrong. Please try again.",
        }));
      }
    },
    [activePath, email, hoursParam, entHours, intakeId, isAuthed, isCartCheckout, cartItems, isProductCheckout, leadUpsellToken, pageLocale, productId, router, tierData],
  );

  // Load checkout session when entering payment step
  useEffect(() => {
    if (step === 3 || (!isEnterprise && step === 2)) {
      createCheckout(activeTier, activeBilling, Array.from(checkedAddons));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const appliedPromoCode =
    promoStatus.state === "applied" ? promoStatus.code : null;

  // Deferred inline path: create the subscription + return its client secret at
  // PAY time (called by DeferredTierCheckout on submit). Exactly one subscription
  // per completed checkout — no throwaway spawn. Mirrors createCheckout's error
  // handling but returns a discriminated outcome so this component keeps owning
  // navigation (email step, dashboard, free grant).
  const createDeferredIntent = useCallback(async (): Promise<IntentOutcome> => {
    const guestEmail = email.trim();
    const body = {
      tierSlug: activeTier,
      billing: activeBilling,
      path: activePath,
      locale: pageLocale,
      ...(guestEmail ? { email: guestEmail } : {}),
      ...(seatsRef.current > 1 ? { seats: seatsRef.current } : {}),
      ...(checkedAddons.size > 0
        ? { orderBumpProductIds: Array.from(checkedAddons) }
        : {}),
      ...(intakeId ? { intakeId } : {}),
      ...(appliedPromoCode ? { promotionCode: appliedPromoCode } : {}),
      // See the note on the inline path above — Opinly's visitor join key.
      ...(opinlyAnonId() ? { anonId: opinlyAnonId() } : {}),
    };

    let res: Response;
    try {
      res = await fetch("/api/billing/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      return { kind: "error", message: "Network error. Please try again." };
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      // Existing active subscriber → dashboard, never a dead-end.
      if (
        res.status === 409 &&
        (data.detail === "active_subscription" ||
          /active subscription/i.test(String(data.error ?? "")))
      ) {
        router.replace(`/${pageLocale}/dashboard`);
        return { kind: "active_subscription" };
      }
      // Authed buyer missing a billing email → inline prompt in the payment column.
      if (
        isAuthed &&
        (data.detail === "user_email_missing" || data.detail === "account_exists")
      ) {
        const msg =
          data.detail === "account_exists"
            ? "That email is already used by another account. Try a different one."
            : "Add your billing email to complete checkout.";
        setNeedsEmail(true);
        setCaptureError(msg);
        return { kind: "need_email", message: msg };
      }
      // Guest with no/invalid email → bounce to the email step.
      if (
        res.status === 401 ||
        data.detail === "account_exists" ||
        data.detail === "invalid_email" ||
        data.detail === "user_email_missing"
      ) {
        const msg =
          data.detail === "account_exists"
            ? "You already have an account with this email. Please sign in to continue."
            : "Enter your email to continue to payment.";
        setCaptureError(msg);
        setStep(1);
        return { kind: "need_email", message: msg };
      }
      return {
        kind: "error",
        message:
          (data.error || "Failed to start payment") +
          (data.detail ? ` (${data.detail})` : ""),
      };
    }

    // 100%-off promo → server granted access already; skip Stripe.
    if (data.free && data.redirectUrl) {
      return { kind: "free_redirect", url: data.redirectUrl };
    }
    if (!data.clientSecret) {
      return { kind: "error", message: "Payment could not be started. Please try again." };
    }
    return {
      kind: "created",
      intent: {
        clientSecret: data.clientSecret,
        intentType: data.intentType === "setup" ? "setup" : "payment",
      },
    };
  }, [
    activeTier,
    activeBilling,
    activePath,
    pageLocale,
    email,
    intakeId,
    checkedAddons,
    appliedPromoCode,
    isAuthed,
    router,
  ]);

  // Authed buyer supplying their missing billing email: re-run checkout with the
  // email in the body so the server can backfill User.email and proceed.
  const submitBillingEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setCaptureError("Enter your billing email.");
      return;
    }
    setCaptureError(null);
    // Deferred path: the email now lives in state and rides the next Pay click
    // (createDeferredIntent includes it). Just dismiss the prompt and re-show the
    // payment form. The upfront flow re-runs createCheckout to backfill + reload.
    if (isInlineDeferred) {
      setNeedsEmail(false);
      return;
    }
    createCheckout(activeTier, activeBilling, Array.from(checkedAddons), appliedPromoCode);
  };

  // Enterprise dev-hours package change: re-mint the one-time PaymentIntent for
  // the newly selected package so the summary + charge track the selection.
  const handleEntHoursChange = (hours: number) => {
    if (hours === entHours) return;
    setEntHours(hours);
    router.replace(`/checkout?tier=enterprise&hours=${hours}&path=${activePath}&step=3`, {
      scroll: false,
    });
    createCheckout("enterprise", activeBilling, Array.from(checkedAddons), appliedPromoCode, hours);
  };

  // Billing change
  const handleBillingChange = (period: BillingPeriod) => {
    setActiveBilling(period);
    router.replace(`/checkout?tier=${activeTier}&billing=${period}&path=${activePath}&step=3`, {
      scroll: false,
    });
    createCheckout(activeTier, period, Array.from(checkedAddons), appliedPromoCode);
  };

  // Tier switch (downsell / enterprise upsell). A live promo is re-validated
  // against the new tier; when it no longer applies we drop it with a visible
  // message instead of letting the backend reject with an opaque error.
  const handleTierSwitch = async (slug: CheckoutTierSlug) => {
    setActiveTier(slug);
    const newBilling: BillingPeriod = "yearly";
    setActiveBilling(newBilling);
    router.replace(`/checkout?tier=${slug}&billing=${newBilling}&path=${activePath}&step=3`, {
      scroll: false,
    });
    setCheckedAddons(new Set());
    let promo = appliedPromoCode;
    if (promo) {
      try {
        const res = await fetch("/api/billing/promo/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: promo, tierSlug: slug, billing: newBilling }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.valid) {
          setPromoStatus({
            state: "error",
            message: `Code ${promo} doesn't apply to this plan, so it was removed.`,
          });
          promo = null;
        }
      } catch {
        // Validator unreachable: keep the code, the intent route re-checks.
      }
    }
    createCheckout(slug, newBilling, [], promo);
  };

  // Order bump toggle, flips a single addon id in checkedAddons and rebuilds
  // the Stripe intent so the price + invoice reflect the new cart immediately.
  // Must skip if the form is mid-switch to avoid racing two intent creations.
  const handleBumpToggle = (addonId: string) => {
    if (checkoutState.status === "switching") return;
    const next = new Set(checkedAddons);
    if (next.has(addonId)) next.delete(addonId);
    else next.add(addonId);
    setCheckedAddons(next);
    trackEvent("order_bump_toggle", {
      mechanic: "order_bump",
      addonId,
      added: next.has(addonId),
      tier: activeTier,
      billing: activeBilling,
    });
    createCheckout(activeTier, activeBilling, Array.from(next), appliedPromoCode);
  };

  // Promo validate + apply, validator is read-only, the intent route re-checks
  // on the next createCheckout call. If Stripe rejects the combination (e.g.
  // the code is restricted to another product), the error surfaces there.
  const handlePromoApply = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoStatus({ state: "checking" });
    try {
      const res = await fetch("/api/billing/promo/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          tierSlug: activeTier,
          billing: activeBilling,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid) {
        setPromoStatus({
          state: "error",
          message: data.error ?? "That code isn't valid.",
        });
        return;
      }
      setPromoStatus({
        state: "applied",
        code: data.code,
        percentOff: data.percentOff ?? null,
        amountOff: data.amountOff ?? null,
        description: data.description ?? "Discount applied",
      });
      createCheckout(
        activeTier,
        activeBilling,
        Array.from(checkedAddons),
        data.code,
      );
    } catch {
      setPromoStatus({
        state: "error",
        message: "Couldn't check that code right now.",
      });
    }
  };

  const handlePromoRemove = () => {
    setPromoInput("");
    setPromoStatus({ state: "idle" });
    createCheckout(activeTier, activeBilling, Array.from(checkedAddons), null);
  };

  // Build the return_url passed to Stripe after confirm. Stripe appends
  // ?payment_intent=... (or ?setup_intent=...) automatically when the payment
  // needs a redirect; otherwise confirmPayment resolves inline and the form
  // navigates manually. That appended intent id is the SAME identifier the
  // post-purchase pages reconcile with via /api/billing/intent/return (see
  // SuccessClient + UpsellClient), so no session_id is ever minted here.
  const returnUrl = useMemo(() => {
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    // Combo basket checkout, leg 1 success -> advance to leg 2. Dropping
    // `cart` from the URL is what makes the next mount render the plain
    // tier-subscription flow (isCartCheckout becomes false); `leg=2` drives
    // the step-2 banner below.
    if (isComboCheckout) {
      const qs = new URLSearchParams({
        tier: activeTier,
        billing: activeBilling,
        path: activePath,
        step: "3",
        leg: "2",
        source: "basket",
      });
      return `${origin}/checkout?${qs.toString()}`;
    }
    // Enterprise dev-hours stays on /checkout/success: it has a bespoke kickoff
    // block (book call + Discord role connect) and there is no AOV ladder above
    // it. Tag the URL so that block renders. Stripe appends ?payment_intent=...
    if (effectiveHours) {
      return `${origin}/checkout/success?kind=enterprise_hours&hours=${encodeURIComponent(effectiveHours)}`;
    }
    // SUBSCRIPTION + PRODUCT buyers route to the post-purchase upsell ladder so
    // the built /checkout/upsell page is actually reachable (AOV). The upsell
    // page reconciles off the Stripe-appended payment_intent / setup_intent id,
    // exactly like SuccessClient, then falls through to /checkout/success.
    return `${origin}/checkout/upsell`;
  }, [effectiveHours, isComboCheckout, activeTier, activeBilling, activePath]);

  // For product / cart checkout, skip step 1 and go straight to Stripe (a guest
  // with no email is bounced back to step 1 by the 401 handler in createCheckout).
  useEffect(() => {
    if ((isProductCheckout || isCartCheckout) && step === 1) setStep(3);
  }, [isProductCheckout, isCartCheckout, step]);

  // Combo leg-2 mount reached via Stripe's 3DS-redirect return (F4): Stripe
  // appends payment_intent + payment_intent_client_secret to `returnUrl`
  // itself and navigates the browser directly, bypassing the inline
  // onSuccess callback (handleComboLeg1Success never runs on a real
  // redirect). Retrieve the real PaymentIntent here so a DECLINED leg-1
  // payment is never presented as paid, and a SUCCEEDED one still clears the
  // basket's product lines. Absent this param (inline-success return, or any
  // other leg-2 mount), assume paid — that path already cleared the basket
  // before navigating.
  const legTwoReturnedSecret = isComboLegTwo
    ? searchParams.get("payment_intent_client_secret")
    : null;
  const [comboLeg1Status, setComboLeg1Status] = useState<
    "assumed_paid" | "checking" | "paid" | "processing"
  >(legTwoReturnedSecret ? "checking" : "assumed_paid");

  useEffect(() => {
    if (!legTwoReturnedSecret) return;
    let cancelled = false;
    (async () => {
      const legTwoQs = new URLSearchParams({
        tier: activeTier,
        billing: activeBilling,
        path: activePath,
        step: "3",
        leg: "2",
        source: "basket",
      });
      const stripe = await getStripeForRetrieve();
      if (cancelled) return;
      if (!stripe) {
        // Can't confirm either way — never claim paid; proceed to leg 2 with
        // an honest "still processing" note instead of blocking the buyer.
        setComboLeg1Status("processing");
        router.replace(`/checkout?${legTwoQs.toString()}`, { scroll: false });
        return;
      }
      const { paymentIntent } = await stripe.retrievePaymentIntent(legTwoReturnedSecret);
      if (cancelled) return;
      const status = paymentIntent?.status;
      if (status === "succeeded") {
        clearBasketProductLines();
        trackEvent("checkout_leg_completed", { leg: 1 });
        setComboLeg1Status("paid");
        router.replace(`/checkout?${legTwoQs.toString()}`, { scroll: false });
      } else if (status === "processing") {
        setComboLeg1Status("processing");
        router.replace(`/checkout?${legTwoQs.toString()}`, { scroll: false });
      } else {
        // Declined / requires_action / requires_payment_method / canceled —
        // never present it as paid. Send the buyer back to the cart leg (drop
        // leg=2) with a visible error so they can retry. The product lines
        // were never cleared for this failed leg, so rebuild `cart=` from the
        // still-persisted basket.
        const raw = loadCart();
        const cartQs = Object.keys(raw)
          .filter((id) => raw[id] > 0)
          .map((id) => `${id}:${raw[id]}`)
          .join(",");
        const retryQs = new URLSearchParams({
          tier: activeTier,
          billing: activeBilling,
          path: activePath,
          step: "3",
          source: "basket",
          paymentError: "1",
        });
        if (cartQs) retryQs.set("cart", cartQs);
        router.replace(`/checkout?${retryQs.toString()}`, { scroll: false });
      }
    })();
    return () => {
      cancelled = true;
    };
    // Mount-only: this reconciles the ONE redirect this page was loaded with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legTwoReturnedSecret]);

  // ---------------------------------------------------------------------------
  // Product checkout (simple, skip step 1)
  // ---------------------------------------------------------------------------

  if (isProductCheckout || isCartCheckout) {
    return (
      <div className="min-h-screen bg-background">
        <CheckoutHeader backHref={isCartCheckout ? `/${pageLocale}/services` : "/"} backLabel="Back" />
        <main className="mx-auto max-w-3xl px-6 py-10 sm:py-16">
          {isComboCheckout && (
            <CheckoutStepBanner
              leg={1}
              otherLegSummary={`Then: ${tierData.name} membership, ${
                activeBilling === "quarterly" ? "per quarter" : membershipBillingLabel(activeBilling)
              }`}
            />
          )}
          {comboLeg1PaymentError && (
            <div
              role="alert"
              className="mb-4 rounded-[10px] border border-destructive/40 bg-destructive/5 px-4 py-3 text-[13px] text-destructive"
            >
              Your one-time items payment didn&apos;t go through. Please try again below.
            </div>
          )}
          {/* Guest (or authed-with-no-email) buyer: capture email before Stripe,
              so cart/product checkout never dead-ends on a spinner. */}
          {!checkoutState.clientSecret && (needsEmail || (!isAuthed && Boolean(captureError))) ? (
            <form onSubmit={submitBillingEmail} className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h1 className="text-[18px] font-bold text-foreground">Enter your email to continue</h1>
              <p className="mt-1 text-[13px] text-muted-foreground">
                We&apos;ll send your receipt and access details here.
              </p>
              <div className="relative mt-4">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background py-3 pl-10 pr-4 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                />
              </div>
              {captureError && (
                <p className="mt-2 text-[12px] text-destructive" role="alert">{captureError}</p>
              )}
              <button type="submit" className="co-cta mt-4 w-full px-6 py-3.5 text-[13px]">
                Continue to payment
              </button>
            </form>
          ) : (
            <>
          {checkoutState.status === "loading" && <LoadingSpinner />}
          {checkoutState.status === "error" && (
            <ErrorCard message={checkoutState.errorMessage} backHref="/" dashboardHref={`/${pageLocale}/dashboard`} />
          )}
          {(checkoutState.status === "ready" || checkoutState.status === "switching") &&
            checkoutState.clientSecret && (
              <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
                {/* Any cart checkout (combo leg 1 OR a plain single-leg cart
                    buy) must clear the paid product lines on inline success,
                    not just the combo case, so re-entering this URL never
                    re-attempts the same PaymentIntent (finding: paid items
                    reappearing). 3DS-redirect path clears in SuccessClient. */}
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
                  onSuccess={isCartCheckout ? handleComboLeg1Success : undefined}
                />
                {/* Cart checkout had no promo entry point (finding: promo dead
                    on the cart leg) — reuses the same PromoCodeField + apply/
                    remove handlers the tier flow already wires; createCheckout
                    already forwards promotionCode into the cart-checkout POST
                    body for either branch. */}
                {isCartCheckout && (
                  <div className="cv-promo mt-5">
                    <PromoCodeField
                      input={promoInput}
                      onInputChange={setPromoInput}
                      status={promoStatus}
                      onApply={handlePromoApply}
                      onRemove={handlePromoRemove}
                    />
                  </div>
                )}
                <TrustSignals className="mt-8" />
              </div>
            )}
            </>
          )}
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // STEP 1: Account Info
  // ---------------------------------------------------------------------------

  // Wait for the lead cache AND the auth check before painting, avoids a
  // sign-in → payment flash for buyers who are already logged in.
  if (!leadHydrated || authStatus === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-accent" aria-label="Loading" />
      </div>
    );
  }

  if (step === 1) {
    const oauthCallback = `/checkout?tier=${encodeURIComponent(activeTier)}&billing=${encodeURIComponent(activeBilling)}&path=${encodeURIComponent(activePath)}&step=2`;
    // Enterprise dev-hours is a one-time service: show the pack price in the
    // buyer's display currency, not the membership cadence. Enterprise always
    // resolves to a package (default 8h), so the header is consistent.
    const hoursPkgForHeader = isEnterprise
      ? hourPackage(effectiveHours ?? 8) ?? HOUR_PACKAGES[0]
      : null;
    const priceLine = hoursPkgForHeader
      ? `${formatMoney(hoursPackageMinor(hoursPkgForHeader, displayCurrency), displayCurrency)} one-time · ${hoursPkgForHeader.name}`
      : activeBilling === "lifetime"
        ? `${formatMoney(tierPricing.lifetime ?? 0, displayCurrency)} one-time`
        : activeBilling === "yearly"
          ? `${formatMoney(Math.round((tierPricing.yearly ?? 0) / 12), displayCurrency)}/mo billed yearly`
          : `${formatMoney(tierPricing.monthly, displayCurrency)}/mo`;
    return (
      <SignInPage
        heroImageSrc="/images/banners/quasar-signup-bg.jpg"
        brandName="FiveM Coach"
        eyebrow="by Quasar Store"
        title={
          <>
            Join <span className="text-accent">{tierData.name}</span>
          </>
        }
        description={`Step 1 of 2 · ${priceLine}`}
      >
        <div className="space-y-4">
          {/* OAuth, Google / Discord / GitHub, same row as sign up + log in */}
          <SocialButtons
            callbackUrl={oauthCallback}
            onBeforeSignIn={() =>
              sessionStorage.setItem(
                "checkout_intent",
                JSON.stringify({ tier: activeTier, billing: activeBilling, path: activePath }),
              )
            }
          />

          {/* Divider */}
          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              or use email
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Email form */}
          <form onSubmit={handleStep1Submit} className="space-y-3">
            <div>
              <label htmlFor="checkout-email" className="sr-only">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="checkout-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background py-3 pl-10 pr-4 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                />
              </div>
            </div>

            {/* Path selector */}
            <div>
              <p className="text-[11px] font-medium text-muted-foreground mb-2">I am a...</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {([
                  { key: "server_owner", label: "Server Creator", description: "Launch and grow a FiveM server." },
                  { key: "developer", label: "Script Creator", description: "Build scripts. Sell on Tebex. Turn your scripts into a product." },
                ] satisfies Array<{ key: CheckoutPath; label: string; description: string }>).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setActivePath(p.key)}
                    className={`rounded-lg border px-3 py-2.5 text-left text-[12px] font-medium transition-colors ${
                      activePath === p.key
                        ? "border-accent bg-accent/5 text-foreground"
                        : "border-border text-muted-foreground hover:border-accent/30"
                    }`}
                  >
                    <span className="block font-semibold text-foreground">{p.label}</span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">{p.description}</span>
                  </button>
                ))}
              </div>
            </div>

            {captureError && (
              <p className="text-[12px] text-destructive" role="alert">
                {captureError}
              </p>
            )}

            <button
              type="submit"
              disabled={isCapturing}
              className="co-cta w-full px-6 py-3.5 text-[13px]"
            >
              {isCapturing ? "..." : "Continue to payment"}
            </button>
          </form>

          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            Your info is used to create your account. No spam.
          </p>
          <Link
            href="/"
            className="block text-center text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            &larr; Back to plans
          </Link>
        </div>
      </SignInPage>
    );
  }

  // ---------------------------------------------------------------------------
  // STEP 2 (Enterprise only): Intake Questionnaire
  // ---------------------------------------------------------------------------

  if (step === 2 && isEnterprise) {
    const handleIntakeSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setIntakeSubmitting(true);

      try {
        await fetch("/api/billing/enterprise-intake", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            goals: intakeGoals.trim(),
            projectDescription: intakeProject.trim(),
            language: intakeLanguage.trim(),
            timezone: intakeTimezone,
            availability: intakeAvailability,
            teamSize: intakeTeamSize,
          }),
        });
      } catch {
        // Non-blocking, continue to payment even if intake save fails
      }

      setIntakeSubmitting(false);
      setStep(3);
    };

    const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    return (
      <div className="min-h-screen bg-background">
        <CheckoutHeader backHref="/" backLabel="Back" />
        <main className="mx-auto max-w-md px-6 py-10 sm:py-16">
          <CheckoutStepDots current="Plan" className="mb-6" />

          <div className="mb-6 text-center">
            <h1 className="text-[20px] font-bold text-foreground">
              Quasar <span className="text-accent">Enterprise</span>
            </h1>
            <p className="mt-1 text-[12px] text-muted-foreground">
              So we can hit the ground running on your onboarding call.
            </p>
          </div>

          <form onSubmit={handleIntakeSubmit} className="space-y-4">
            {/* Goals */}
            <div>
              <label htmlFor="intake-goals" className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Target className="h-3.5 w-3.5 text-muted-foreground" />
                What do you want to achieve?
              </label>
              <textarea
                id="intake-goals"
                required
                rows={3}
                placeholder="e.g. Launch a 64-slot RP server, build a custom MDT, grow to 200+ players..."
                value={intakeGoals}
                onChange={(e) => setIntakeGoals(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 resize-none"
              />
            </div>

            {/* Project description */}
            <div>
              <label htmlFor="intake-project" className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                Describe your project or server
              </label>
              <textarea
                id="intake-project"
                required
                rows={3}
                placeholder="e.g. ESX-based RP server with custom jobs, housing, and economy. Currently at 30 players..."
                value={intakeProject}
                onChange={(e) => setIntakeProject(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20 resize-none"
              />
            </div>

            {/* Language */}
            <div>
              <label htmlFor="intake-language" className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                Preferred language
              </label>
              <input
                id="intake-language"
                type="text"
                required
                placeholder="e.g. English, Spanish, Arabic..."
                value={intakeLanguage}
                onChange={(e) => setIntakeLanguage(e.target.value)}
                className="w-full rounded-xl border border-input bg-background py-3 px-4 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>

            {/* Timezone */}
            <div>
              <label htmlFor="intake-timezone" className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                Your timezone
              </label>
              <select
                id="intake-timezone"
                required
                value={intakeTimezone || detectedTimezone}
                onChange={(e) => setIntakeTimezone(e.target.value)}
                className="w-full rounded-xl border border-input bg-background py-3 px-4 text-[13px] text-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
              >
                <option value="">Select timezone</option>
                {[
                  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
                  "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin",
                  "Europe/Istanbul", "Asia/Dubai", "Asia/Kolkata", "Asia/Shanghai",
                  "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland",
                ].map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace("_", " ").replace("/", " / ")}
                    {tz === detectedTimezone ? " (detected)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Availability */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                When are you available for calls?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: "weekday-morning", label: "Weekday mornings" },
                  { key: "weekday-afternoon", label: "Weekday afternoons" },
                  { key: "weekday-evening", label: "Weekday evenings" },
                  { key: "weekends", label: "Weekends" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIntakeAvailability(opt.key)}
                    className={`rounded-lg border px-3 py-2.5 text-[12px] font-medium transition-colors ${
                      intakeAvailability === opt.key
                        ? "border-accent bg-accent/5 text-foreground"
                        : "border-border text-muted-foreground hover:border-accent/30"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Team size */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                Team size
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { key: "solo", label: "Solo" },
                  { key: "2-5", label: "2-5" },
                  { key: "6-10", label: "6-10" },
                  { key: "10+", label: "10+" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setIntakeTeamSize(opt.key)}
                    className={`rounded-lg border px-3 py-2.5 text-[12px] font-medium transition-colors ${
                      intakeTeamSize === opt.key
                        ? "border-accent bg-accent/5 text-foreground"
                        : "border-border text-muted-foreground hover:border-accent/30"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={intakeSubmitting || !intakeGoals.trim() || !intakeProject.trim()}
              className="co-cta w-full px-6 py-3.5 text-[13px]"
            >
              {intakeSubmitting ? "..." : "Continue to payment"}
            </button>
          </form>

          <p className="mt-6 text-center text-[10px] text-muted-foreground">
            This helps us prepare your onboarding. You can update these anytime.
          </p>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // STEP 3 (or STEP 2 for non-Enterprise): Payment
  // ---------------------------------------------------------------------------

  return (
    <div className="relative min-h-screen bg-background">
      <div className="relative z-[1]">
      {/* v3 top bar: back, brand, secure tag, theme toggle. The progress dots
          are gone on purpose (decluttered) — this is the last step anyway. */}
      <header className="cv-topbar cv-anim">
        <div className="cv-topbar-left">
          <Link href="/" aria-label="Back" className="cv-back">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <span className="cv-logo">
            <Image
              src="/logos/logoazul.webp"
              alt=""
              width={22}
              height={22}
              className="h-[22px] w-[22px] rounded-md object-contain"
            />
            <span className="cv-brand">FiveM Coach</span>
            <span className="cv-by">by Quasar</span>
          </span>
        </div>
        <div className="cv-topbar-right">
          <span className="cv-secure">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Secure checkout</span>
          </span>
          <button
            type="button"
            className="cv-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="cv-page">
        {isComboLegTwo && (
          <CheckoutStepBanner
            leg={2}
            otherLegSummary={
              comboLeg1Status === "processing"
                ? "One-time items: payment still processing."
                : comboLeg1Status === "checking"
                  ? "Confirming your one-time items payment…"
                  : "One-time items already paid."
            }
          />
        )}
        {checkoutState.status === "error" && (
          <ErrorCard message={checkoutState.errorMessage} backHref="/" dashboardHref={`/${pageLocale}/dashboard`} />
        )}

        {(checkoutState.status === "loading" ||
          checkoutState.status === "ready" ||
          checkoutState.status === "switching") && (() => {
          const pathAddons =
            ADDONS_BY_PATH[activePath] ?? ADDONS_BY_PATH.server_owner;
          // Exactly ONE order bump pre-payment. Path-specific, never two.
          const bumpAddon = pathAddons[0] ?? null;
          const bumpChecked = bumpAddon ? checkedAddons.has(bumpAddon.id) : false;
          // Right-rail "Add to your order": real, server-priced add-ons surfaced
          // below the summary. The path kit is dropped for Builder (pro) because
          // it's already the in-cart bump on the left — never show the same offer
          // twice. Enterprise dev-hours now supports bumps (the intent folds them
          // into the one-time charge) but only shows the Script Builds — the
          // calls/kits read as noise next to a done-with-you package.
          const railUpsellAddons: OrderBumpProduct[] = isEnterprise
            ? SCRIPT_BUILD_ADDONS
            : [
                ...UNIVERSAL_ADDONS,
                ...(activeTier === "pro" ? [] : pathAddons),
                ...SCRIPT_BUILD_ADDONS,
              ];
          const railUpsellItems: RailUpsellItem[] = railUpsellAddons.map((a) => ({
            id: a.id,
            title: a.title,
            priceLabel: formatMoney(
              localizedAddonMinor(a.price, displayCurrency),
              displayCurrency,
            ),
            worthLabel: a.worthCents
              ? formatMoney(
                  localizedAddonMinor(a.worthCents, displayCurrency),
                  displayCurrency,
                )
              : null,
            checked: checkedAddons.has(a.id),
            icon: a.icon,
          }));
          // Enterprise = one-time dev-hours package (never a subscription). The
          // tier price IS the selected package price in the display currency; no
          // seats, no yearly savings, no /mo cadence.
          const entPackage = isEnterprise
            ? hourPackage(entHours) ?? HOUR_PACKAGES[0]
            : null;
          const tierPriceCents = entPackage
            ? hoursPackageMinor(entPackage, displayCurrency)
            : billingChargeCents(tierPricing, activeBilling);
          const selectedAddons = Array.from(checkedAddons)
            .map((id) => allAddons.find((a) => a.id === id))
            .filter((a): a is OrderBumpProduct => Boolean(a));
          const addonsTotalCents = selectedAddons.reduce(
            // PPP-localize each bump (same helper the bump card + server charge
            // use) so the summary total matches what's actually charged.
            (sum, a) => sum + localizedAddonMinor(a.price, displayCurrency),
            0,
          );
          const subtotalCents =
            tierPriceCents +
            Math.max(0, seats - 1) * seatPriceMinor(tierPriceCents, displayCurrency) +
            addonsTotalCents;
          // Prefer the authoritative discount from Stripe when available; fall
          // back to local estimate so the UI feels responsive during a switch.
          const appliedDiscountCents = (() => {
            if (checkoutState.discountCents > 0) return checkoutState.discountCents;
            if (promoStatus.state !== "applied") return 0;
            if (promoStatus.percentOff) {
              return Math.round((subtotalCents * promoStatus.percentOff) / 100);
            }
            if (promoStatus.amountOff) {
              return Math.min(promoStatus.amountOff, subtotalCents);
            }
            return 0;
          })();
          const periodLabel = entPackage
            ? `One-time · ${entPackage.name}`
            : activeBilling === "monthly"
              ? "Billed monthly"
              : activeBilling === "quarterly"
                ? "Billed every 3 months"
                : activeBilling === "yearly"
                  ? "Billed yearly"
                  : "One-time · Access forever";

          // When the Stripe customer is pinned to a different currency than
          // the page display, the order summary and pay CTA must show the
          // REAL charge. Re-derive every money line in the charge currency;
          // the note in step 1 explains the lock. Display currency keeps
          // driving the plan picker so browsing stays in the buyer's choice.
          const summaryCurrency =
            checkoutState.chargeCurrency &&
            checkoutState.chargeCurrency !== displayCurrency &&
            isTier1Currency(checkoutState.chargeCurrency)
              ? checkoutState.chargeCurrency
              : displayCurrency;
          const summaryPricing =
            summaryCurrency === displayCurrency
              ? tierPricing
              : getTierPricing(activeTier, summaryCurrency);
          // Enterprise hours: price the package in the charge currency (a curated
          // currency_option on the Stripe Price), so the summary equals the charge.
          const summaryTierPriceCents = entPackage
            ? hoursPackageMinor(entPackage, summaryCurrency)
            : billingChargeCents(summaryPricing, activeBilling);

          // Team seats: seat 1 is the plan price; every extra seat bills the
          // seat-extension price (30% of the plan — "70% off"). Mirrors the
          // Stripe seat prices exactly (seatPriceMinor = the generator math).
          const extraSeats = Math.max(0, seats - 1);
          const seatUnitCents = seatPriceMinor(summaryTierPriceCents, summaryCurrency);
          const seatsCents = extraSeats * seatUnitCents;
          const seatSavingCents = extraSeats * (summaryTierPriceCents - seatUnitCents);
          const grossSeatsCents = summaryTierPriceCents * seats;
          const displaySeatSavingCents =
            extraSeats *
            (tierPriceCents - seatPriceMinor(tierPriceCents, displayCurrency));
          const seatsAvailable = !isEnterprise && !hoursParam && !isProductCheckout;

          // Addons re-derived in the CHARGE currency (addonsTotalCents is in the
          // display currency) so a pinned customer's summary matches the charge.
          const summaryAddonsTotalCents =
            summaryCurrency === displayCurrency
              ? addonsTotalCents
              : selectedAddons.reduce(
                  (sum, a) => sum + localizedAddonMinor(a.price, summaryCurrency),
                  0,
                );
          const summarySubtotalCents =
            summaryTierPriceCents + seatsCents + summaryAddonsTotalCents;
          const summaryDiscountCents = (() => {
            if (summaryCurrency === displayCurrency) return appliedDiscountCents;
            // Stripe's discount is already in the charge currency.
            if (checkoutState.discountCents > 0) return checkoutState.discountCents;
            if (promoStatus.state !== "applied") return 0;
            if (promoStatus.percentOff) {
              return Math.round((summarySubtotalCents * promoStatus.percentOff) / 100);
            }
            if (promoStatus.amountOff) {
              return Math.min(promoStatus.amountOff, summarySubtotalCents);
            }
            return 0;
          })();
          const summaryBilledTodayCents =
            checkoutState.intentType === "setup"
              ? 0
              : Math.max(0, summarySubtotalCents - summaryDiscountCents);
          // Approximate preview line for pinned customers (display only). Shows
          // the charge converted into the currency they picked above; the charge
          // itself never leaves summaryCurrency.
          const previewC = isCurrencyPinned ? previewCurrency : null;
          const summaryApproxLine =
            previewC && previewC !== summaryCurrency && canApprox(summaryCurrency, previewC)
              ? `≈ ${formatMoney(
                  approxConvertMinor(summaryBilledTodayCents, summaryCurrency, previewC),
                  previewC,
                )} in ${previewC}, approximate`
              : null;
          // No "you save vs monthly" anchor for one-time dev hours.
          const summaryListPriceCents = entPackage
            ? null
            : activeBilling === "yearly"
              ? summaryPricing.monthly * 12
              : activeBilling === "quarterly"
                ? summaryPricing.monthly * 3
                : null;

          return (
            <div className="cv-grid">
              {/* ─── LEFT: plan → bump → payment → reviews ─── */}
              <div className="cv-main">
                {/* Step 1 */}
                <section className="cv-card cv-anim cv-d1">
                  <div className="cv-step-head">
                    <h2 className="cv-step-title">Pick your plan</h2>
                    {/* Currency picker. Geo sets the default; the buyer can
                        switch. Pinned customers get re-resolved server-side
                        and the banner below explains the lock. */}
                    <div className="cv-currency" role="group" aria-label="Display currency">
                      {(["USD", "EUR", "GBP", "AED"] as const).map((c) => {
                        // Pinned buyers: the picker PREVIEWS the total in c
                        // (display only, never re-charges). Non-pinned buyers: it
                        // drives the real charge currency via createCheckout.
                        const selected = isCurrencyPinned
                          ? (previewCurrency ?? pinnedCurrency) === c
                          : displayCurrency === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={selected}
                            disabled={checkoutState.status === "switching"}
                            title={
                              isCurrencyPinned
                                ? `Charged in ${pinnedCurrency}; ${c} shows an approximate preview`
                                : undefined
                            }
                            onClick={() => {
                              if (isCurrencyPinned) {
                                setPreviewCurrency(c === pinnedCurrency ? null : c);
                                return;
                              }
                              if (displayCurrency === c) return;
                              setCurrency(c);
                              createCheckout(
                                activeTier,
                                activeBilling,
                                Array.from(checkedAddons),
                                appliedPromoCode,
                              );
                            }}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <p className="cv-step-sub">
                    {isEnterprise
                      ? "Pick your dev-hours package. One-time payment, scoped with you first, you own the result."
                      : "One program, every plan. Switch or cancel whenever, no emails, no guilt-trips."}
                  </p>

                  {isCurrencyPinned && (
                    <div className="cv-pinned">
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                      <span>
                        {isEnterprise || activeBilling === "lifetime"
                          ? "This charges"
                          : "Your subscription bills"}{" "}
                        in <strong>{checkoutState.chargeCurrency}</strong> from your first
                        purchase. Pick a currency above to preview the approximate
                        amount, your bank sets the final rate.
                      </span>
                    </div>
                  )}

                  {/* Enterprise = one-time dev-hours packages (never a
                      subscription). The buyer picks a package here; the summary
                      + charge track the selection. */}
                  {isEnterprise ? (
                    <div className="cv-plans" role="radiogroup" aria-label="Dev-hours package">
                      {HOUR_PACKAGES.map((pkg) => {
                        const isActive = entHours === pkg.hours;
                        return (
                          <button
                            key={pkg.hours}
                            type="button"
                            className="cv-plan"
                            onClick={() => handleEntHoursChange(pkg.hours)}
                            disabled={checkoutState.status === "switching"}
                            aria-pressed={isActive}
                          >
                            <span className="cv-radio" aria-hidden="true" />
                            <span className="cv-plan-meta">
                              <span className="cv-plan-name-line">
                                <span className="cv-plan-name">{pkg.label}</span>
                                {pkg.hours === 8 && (
                                  <span className="cv-badge cv-badge-neutral">Full base</span>
                                )}
                              </span>
                              <span className="cv-plan-helper">
                                {ENT_HOURS_STAGE[pkg.hours] ?? "scoped with you first"}
                              </span>
                            </span>
                            <span className="cv-plan-price">
                              {formatMoney(hoursPackageMinor(pkg, displayCurrency), displayCurrency)}
                              <small style={{ marginLeft: 6 }}>one-time</small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="cv-plans">
                      {billingOptions.map((opt) => {
                        const isActive = activeBilling === opt.period;
                        const helper =
                          opt.period === "monthly"
                            // Answers the "can I start monthly and go yearly later?"
                            // pre-sale question at the moment of choice. Real
                            // capability: one-click prorated switch via
                            // POST /api/billing/yearly-upgrade.
                            ? "Month to month. Switch to yearly or leave anytime."
                            : opt.period === "quarterly"
                              ? "Billed every 3 months."
                              : opt.period === "yearly"
                                ? `${opt.detail ?? ""}${opt.detail ? ", " : ""}billed once a year.`
                                : "Pay once. Yours forever, every update included.";
                        return (
                          <button
                            key={opt.period}
                            type="button"
                            className="cv-plan"
                            onClick={() => handleBillingChange(opt.period)}
                            disabled={checkoutState.status === "switching"}
                            aria-pressed={isActive}
                          >
                            <span className="cv-radio" aria-hidden="true" />
                            <span className="cv-plan-meta">
                              <span className="cv-plan-name-line">
                                <span className="cv-plan-name">{opt.label}</span>
                                {opt.badge && <span className="cv-badge">{opt.badge}</span>}
                                {opt.period === "lifetime" && !opt.badge && (
                                  <span className="cv-badge cv-badge-neutral">Pay once</span>
                                )}
                              </span>
                              <span className="cv-plan-helper">{helper}</span>
                            </span>
                            <span className="cv-plan-price">
                              {opt.perMonth}
                              {opt.suffix && <small>{opt.suffix}</small>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Team seats stepper (ThriveCart quantity mechanic, real
                      seat-extension pricing: each extra seat is 30% of the
                      plan price = 70% off). */}
                  {seatsAvailable && (
                    <div className={`cv-seats${seats > 1 ? " has-team" : ""}`}>
                      <span className="cv-seats-icon">
                        <IconSeats />
                      </span>
                      <span className="cv-seats-meta">
                        <span className="cv-seats-title">
                          {seats > 1 ? `${seats} seats` : "Just me"}
                        </span>
                        <span className="cv-seats-helper">
                          {seats > 1
                            ? `You're saving ${formatMoney(displaySeatSavingCents, displayCurrency)} with the team rate.`
                            : "Coaching your team too? Every extra seat is 70% off."}
                        </span>
                      </span>
                      <span className="cv-stepper">
                        <button
                          type="button"
                          aria-label="Remove a seat"
                          disabled={seats <= 1 || checkoutState.status === "switching"}
                          onClick={() => {
                            changeSeats(seats - 1);
                            createCheckout(
                              activeTier,
                              activeBilling,
                              Array.from(checkedAddons),
                              appliedPromoCode,
                            );
                          }}
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="cv-stepper-value" aria-live="polite">
                          {seats}
                        </span>
                        <button
                          type="button"
                          aria-label="Add a seat"
                          disabled={seats >= 10 || checkoutState.status === "switching"}
                          onClick={() => {
                            changeSeats(seats + 1);
                            createCheckout(
                              activeTier,
                              activeBilling,
                              Array.from(checkedAddons),
                              appliedPromoCode,
                            );
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                  )}

                  {!isEnterprise && tierPricing.yearly != null && (
                    <p className="cv-popular">
                      <IconBolt />
                      <span>
                        Yearly costs less than{" "}
                        {Math.ceil(tierPricing.yearly / tierPricing.monthly)} months of
                        Monthly.
                      </span>
                    </p>
                  )}
                </section>

                {/* Exactly ONE in-cart order bump: the role-targeted EUR 49 kit
                    (Server Launch Kit / Script Builder Kit, ADDONS_BY_PATH[0]).
                    Builder (pro) only — Elite / Enterprise buyers already hold
                    the higher tier, so the bump is noise there. The EUR 150
                    1-on-1 ascension lives on the post-purchase /checkout/upsell
                    ladder, not in-cart, so it never competes with the OTO. */}
                {activeTier === "pro" && bumpAddon && (
                  <div className="cv-anim cv-d2">
                    <OrderBumpCard
                      addon={bumpAddon}
                      checked={bumpChecked}
                      disabled={checkoutState.status === "switching"}
                      onToggle={() => handleBumpToggle(bumpAddon.id)}
                      priceLabel={formatMoney(localizedAddonMinor(bumpAddon.price, displayCurrency), displayCurrency)}
                      worthLabel={
                        bumpAddon.worthCents
                          ? formatMoney(localizedAddonMinor(bumpAddon.worthCents, displayCurrency), displayCurrency)
                          : null
                      }
                    />
                  </div>
                )}

                {/* Step 2: payment */}
                <section id="payment-area" className="cv-card cv-anim cv-d3 scroll-mt-24">
                  <div className="cv-step-head">
                    <h2 className="cv-step-title">How you&apos;ll pay</h2>
                  </div>
                  <p className="cv-step-sub">
                    Encrypted end to end and processed by Stripe. We never see your card.
                  </p>

                  <div>
                    {needsEmail && (
                      <form
                        onSubmit={submitBillingEmail}
                        className="space-y-3 rounded-xl border border-border bg-card/40 p-4"
                      >
                        <div>
                          <p className="text-[13px] font-semibold text-foreground">
                            Confirm your billing email
                          </p>
                          <p className="mt-0.5 text-[12px] text-muted-foreground">
                            Your account has no email on file. We need one for your receipt to
                            finish this purchase.
                          </p>
                        </div>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="your@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background py-3 pl-10 pr-4 text-[13px] text-foreground placeholder:text-muted-foreground transition-colors focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                          />
                        </div>
                        {captureError && (
                          <p className="text-[12px] text-destructive" role="alert">
                            {captureError}
                          </p>
                        )}
                        <button type="submit" className="co-cta w-full px-6 py-3.5 text-[13px]">
                          Continue to payment
                        </button>
                      </form>
                    )}

                    {/* Inline DEFERRED subscription rail (?co=elements): the
                        PaymentElement is mounted in deferred mode and the
                        subscription is created only on Pay (createDeferredIntent),
                        so no throwaway sub is minted while browsing. */}
                    {isInlineDeferred && !needsEmail && (
                      <DeferredTierCheckout
                        amount={summaryBilledTodayCents}
                        currency={summaryCurrency}
                        returnUrl={returnUrl}
                        stripeLocale={pageLocale}
                        formId={PAY_FORM_ID}
                        onUiStateChange={handlePayUiChange}
                        submitLabel={
                          summaryBilledTodayCents > 0
                            ? `Pay ${formatMoney(summaryBilledTodayCents, summaryCurrency)}`
                            : "Complete secure payment"
                        }
                        submitCaption={guaranteeCaption(activeTier)}
                        createIntent={createDeferredIntent}
                      />
                    )}

                    {!isInlineDeferred &&
                      !needsEmail &&
                      (checkoutState.status === "loading" ||
                        checkoutState.status === "switching") &&
                      !checkoutState.clientSecret && <LoadingSpinner />}

                    {!isInlineDeferred && checkoutState.status === "switching" && checkoutState.clientSecret && (
                      <div className="relative">
                        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-background/70 backdrop-blur-sm">
                          <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Updating your order…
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
