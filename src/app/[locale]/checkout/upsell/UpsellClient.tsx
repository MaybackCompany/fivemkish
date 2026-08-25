"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { useLocale } from "next-intl";
import {
  Loader2,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Zap,
  Clock3,
  RefreshCw,
} from "@/components/icons";
import { normalizePath, type UserPath } from "@/lib/user-path";
import { trackEvent } from "@/lib/analytics";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency, type Tier1Currency } from "@/i18n/config";
import {
  PRICING,
  formatMinorUnits,
} from "@/lib/pricing-matrix";
import { localizedPath } from "@/lib/member-navigation";
import { CheckoutStatusShell } from "@/components/checkout/CheckoutStatusShell";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Path = UserPath;
type UpsellBilling = "monthly" | "quarterly" | "yearly";

function normalizeUpsellBilling(value: string | null): UpsellBilling | null {
  return value === "monthly" || value === "quarterly" || value === "yearly"
    ? value
    : null;
}

function cadencePrice(
  tier: "pro" | "elite",
  billing: UpsellBilling,
  currency: Tier1Currency,
): number | null {
  if (billing === "monthly") return PRICING[tier].monthly[currency];
  if (billing === "yearly") return PRICING[tier].yearly[currency];
  return PRICING[tier].quarterly?.[currency] ?? null;
}

interface UpsellState {
  status:
    | "loading"
    | "pending"
    | "ready"
    | "processing"
    | "upgrade_pending"
    | "error"
    | "done";
  purchaseType: "subscription" | "product" | null;
  tierName: string | null;
  tierSlug: string | null;
  billing: string | null;
  mode: string | null; // "subscription" | "payment" | "setup"
  product: { id: string; title: string; slug: string; pathTag: string | null } | null;
  /** User's chosen niche, drives tailored upsell copy. */
  path: Path | null;
  chargeCurrency: Tier1Currency | null;
  errorMessage: string | null;
}

// ---------------------------------------------------------------------------
// Post-purchase offer (Membership buyer -> VIP)
//
// Single OTO, by design: a Builder buyer upgrades to Elite for the proration
// difference for the live subscription cadence. Every amount is rendered from
// the PRICING matrix in the buyer's resolved currency. NEVER a hardcoded price.
// The charge is owned by /api/billing/upsell (upgrade_tier proration), so this
// surface only displays and routes; it never sets an amount.
// ---------------------------------------------------------------------------

interface EliteOto {
  headline: string;
  description: string;
}

/* Path-aware Builder -> Elite copy. The price framing is constant and built
 * from the matrix below; only the value narrative shifts to the buyer's niche. */
const ELITE_OTO_BY_PATH: Record<Path, EliteOto> = {
  server_owner: {
    headline: "Add a personalized roadmap and setup reviews",
    description:
      "VIP adds a personalized roadmap, stack recommendations, setup reviews, and launch planning to your Membership access.",
  },
  developer: {
    headline: "Add stack guidance and script setup reviews",
    description:
      "VIP adds a personalized roadmap, stack recommendations, setup reviews, and launch planning to your Membership access.",
  },
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function UpsellContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const { currency } = useCurrency();

  // The buyer's resolved display currency. Mirrors PricingPaths/CheckoutClient:
  // a tier-1 currency drives a real matrix row; anything else falls back to USD
  // so every shown price has a charged twin in Stripe currency_options.
  const pickedCurrency: Tier1Currency = isTier1Currency(currency)
    ? currency
    : "USD";

  // The buy flow redirects here with the SAME intent identifier the success
  // page reconciles against (Stripe Elements appends payment_intent / setup_intent
  // after confirm). `session_id` is kept only for the legacy Embedded return.
  const paymentIntent = searchParams.get("payment_intent");
  const setupIntent = searchParams.get("setup_intent");
  // Forward the client_secret Stripe appends so the reconcile endpoint can prove
  // we completed this checkout (required before any guest auto-login).
  const paymentIntentClientSecret = searchParams.get("payment_intent_client_secret");
  const setupIntentClientSecret = searchParams.get("setup_intent_client_secret");
  const sessionId = searchParams.get("session_id");
  // The identifier we forward to /checkout/success so the funnel stays linked.
  const successQuery = (() => {
    const query = new URLSearchParams();
    if (paymentIntent) query.set("payment_intent", paymentIntent);
    if (paymentIntentClientSecret) {
      query.set("payment_intent_client_secret", paymentIntentClientSecret);
    }
    if (setupIntent) query.set("setup_intent", setupIntent);
    if (setupIntentClientSecret) {
      query.set("setup_intent_client_secret", setupIntentClientSecret);
    }
    if (sessionId) query.set("session_id", sessionId);
    return query.toString();
  })();

  const [state, setState] = useState<UpsellState>({
    status: "loading",
    purchaseType: null,
    tierName: null,
    tierSlug: null,
    billing: null,
    mode: null,
    product: null,
    path: null,
    chargeCurrency: null,
    errorMessage: null,
  });
  const displayCurrency = state.chargeCurrency ?? pickedCurrency;

  // Verify the completed purchase. Mirrors SuccessClient's verify(): resolve the
  // reconciliation endpoint from the redirect query (payment_intent / setup_intent
  // -> /api/billing/intent/return; legacy session_id -> /api/billing/checkout/return),
  // then retry up to 3 times while the webhook activates the subscription.
  useEffect(() => {
    const verifyUrl = (() => {
      if (paymentIntent) {
        const secret = paymentIntentClientSecret
          ? `&payment_intent_client_secret=${encodeURIComponent(paymentIntentClientSecret)}`
          : "";
        return `/api/billing/intent/return?payment_intent=${paymentIntent}${secret}`;
      }
      if (setupIntent) {
        const secret = setupIntentClientSecret
          ? `&setup_intent_client_secret=${encodeURIComponent(setupIntentClientSecret)}`
          : "";
        return `/api/billing/intent/return?setup_intent=${setupIntent}${secret}`;
      }
      if (sessionId) {
        return `/api/billing/checkout/return?session_id=${sessionId}`;
      }
      return null;
    })();

    if (!verifyUrl) {
      setState((prev) => ({
        ...prev,
        status: "error",
        errorMessage: "No session found. If you completed a payment, check your email.",
      }));
      return;
    }

    let cancelled = false;

    async function verify(url: string) {
      let sawPendingPayment = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(url, { headers: { Accept: "application/json" } });
          if (!res.ok) throw new Error("Failed to verify payment");
          const data = await res.json();

          if (data.status === "complete") {
            if (cancelled) return;
            // Path: prefer subscription metadata, fall back to product.pathTag.
            // Legacy "entrepreneur" values coerce to "developer" via normalizePath.
            const rawPath: string | null =
              (typeof data.path === "string" ? data.path : null) ??
              (typeof data.product?.pathTag === "string" ? data.product.pathTag : null);
            const resolvedPath: Path | null = rawPath ? normalizePath(rawPath) : null;

            setState({
              status: "ready",
              purchaseType: data.purchaseType,
              tierName: data.tierName
                ? publicOfferLabelForLegacyPlanLabel(data.tierName)
                : null,
              tierSlug: data.tierSlug ?? null,
              billing: data.billing ?? null,
              mode: data.mode ?? null,
              product: data.product ?? null,
              path: resolvedPath,
              chargeCurrency:
                typeof data.currency === "string" &&
                isTier1Currency(data.currency.toUpperCase())
                  ? data.currency.toUpperCase()
                  : null,
              errorMessage: null,
            });
            return;
          }
          if (
            data.status === "pending" ||
            data.status === "processing" ||
            data.status === "requires_capture"
          ) {
            sawPendingPayment = true;
          }
        } catch {
          // Retry while attempts remain.
        }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
      }

      if (!cancelled) {
        setState((prev) => ({
          ...prev,
          status: sawPendingPayment ? "pending" : "error",
          errorMessage: sawPendingPayment
            ? "Stripe is still processing this payment. We have not shown an upgrade or marked access complete."
            : "We could not verify the payment. If you were charged, check your email or contact support.",
        }));
      }
    }

    verify(verifyUrl);
    return () => {
      cancelled = true;
    };
  }, [
    paymentIntent,
    setupIntent,
    sessionId,
    paymentIntentClientSecret,
    setupIntentClientSecret,
  ]);

  // ONLY Membership (pro) buyers see this offer: upgrade to VIP. Everyone else
  // continues to success. No decoy ladder and no hardcoded
  // prices. Product buyers hold no Builder subscription to prorate against, so
  // they are out of scope for the locked upgrade.
  // The accept path now works on the live Elements rail: the upsell route
  // resolves the buyer's subscription from the payment/setup_intent (see
  // handleUpgradeTierFromIntent), so a sessionId is no longer required. We still
  // require SOME purchase identifier so a stray "ready" state can't offer an OTO
  // with nothing to charge against.
  const cadence = normalizeUpsellBilling(state.billing);
  const builderCadenceMinor = cadence
    ? cadencePrice("pro", cadence, displayCurrency)
    : null;
  const vipCadenceMinor = cadence
    ? cadencePrice("elite", cadence, displayCurrency)
    : null;
  const showEliteOto =
    state.status === "ready" &&
    state.tierSlug === "pro" &&
    cadence !== null &&
    builderCadenceMinor !== null &&
    vipCadenceMinor !== null &&
    (!!paymentIntent || !!setupIntent || !!sessionId);
  const oto: EliteOto | null = showEliteOto
    ? ELITE_OTO_BY_PATH[state.path ?? "server_owner"]
    : null;

  // Full-period comparison only. Stripe owns the exact time-based proration and
  // calculates it when the buyer confirms the upgrade.
  const prices = useMemo(() => {
    if (!cadence || builderCadenceMinor == null || vipCadenceMinor == null) {
      return null;
    }
    const fullPeriodDifference = Math.max(0, vipCadenceMinor - builderCadenceMinor);
    const cadenceLabel =
      cadence === "yearly"
        ? "year"
        : cadence === "quarterly"
          ? "3-month period"
          : "month";
    return {
      vip: formatMinorUnits(vipCadenceMinor, displayCurrency),
      fullPeriodDifference: formatMinorUnits(fullPeriodDifference, displayCurrency),
      cadenceLabel,
    };
  }, [builderCadenceMinor, cadence, displayCurrency, vipCadenceMinor]);

  // If no OTO applies, go straight to success once verified.
  useEffect(() => {
    if (state.status === "ready" && !oto) {
      router.replace(`${localizedPath(locale, "/checkout/success")}?${successQuery}`);
    }
  }, [state.status, oto, router, successQuery, locale]);

  // ─── Accept: upgrade Builder -> Elite via the existing proration endpoint ───
  const handleAccept = async () => {
    if (!oto) return;

    trackEvent("upsell_accept", {
      mechanic: "post_purchase_upsell",
      action: "upgrade_tier",
      target: "elite",
    });

    setState((prev) => ({ ...prev, status: "processing" }));

    try {
      // The server resolves the buyer's subscription from whichever identifier
      // is present: a legacy Checkout sessionId, or (live Elements rail) the
      // payment/setup_intent — see handleUpgradeTierFromIntent. Send each id in
      // its own field; the route picks the right resolution path.
      const res = await fetch("/api/billing/upsell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upgrade_tier",
          ...(sessionId ? { sessionId } : {}),
          ...(paymentIntent ? { paymentIntent } : {}),
          ...(setupIntent ? { setupIntent } : {}),
          targetTierSlug: "elite",
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.redirect) {
          router.push(data.redirect);
          return;
        }
        if (data.status === "pending_payment") {
          setState((prev) => ({
            ...prev,
            status: "upgrade_pending",
            errorMessage:
              data.error ??
              "Stripe has not confirmed the upgrade charge. Your current plan remains unchanged.",
          }));
          return;
        }
        throw new Error(data.error || "Failed to process upgrade");
      }

      setState((prev) => ({ ...prev, status: "done" }));
      setTimeout(() => {
        const suffix = successQuery ? `${successQuery}&upsell=accepted` : "upsell=accepted";
        router.push(`${localizedPath(locale, "/checkout/success")}?${suffix}`);
      }, 1500);
    } catch (e) {
      setState((prev) => ({
        ...prev,
        status: "ready",
        errorMessage: e instanceof Error ? e.message : "Something went wrong",
      }));
    }
  };

  // ─── Decline: log it server-side, then continue to success ───
  const handleDecline = () => {
    trackEvent("upsell_decline", {
      mechanic: "post_purchase_upsell",
      action: "upgrade_tier",
      target: "elite",
    });
    // Server-side decline log so take-rate is measurable without the Meta pixel.
    // Pure telemetry: the route's decline branch writes no Stripe object.
    void fetch("/api/billing/upsell", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "decline",
        ...(sessionId ? { sessionId } : {}),
        ...(paymentIntent ? { paymentIntent } : {}),
        ...(setupIntent ? { setupIntent } : {}),
        targetTierSlug: "elite",
      }),
    }).catch(() => {});
    router.push(
      `${localizedPath(locale, "/checkout/success")}${successQuery ? `?${successQuery}` : ""}`,
    );
  };

  // ─── Render states ───

  if (state.status === "loading") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-accent" />
          <p className="text-sm text-muted-foreground">Verifying your payment...</p>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "pending") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <Clock3 className="mx-auto mb-4 h-12 w-12 text-accent" aria-hidden="true" />
          <h1 className="mb-2 font-display text-xl font-semibold text-foreground">
            Payment pending
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
            {state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Check again
          </button>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "error") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive/60" />
          <h1 className="text-xl font-bold font-display text-foreground mb-2">
            Something went wrong
          </h1>
          <p className="text-sm text-muted-foreground mb-6">{state.errorMessage}</p>
          <a
            href={localizedPath(locale, "/#pricing")}
            className="inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Try again
          </a>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "upgrade_pending") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <Clock3 className="mx-auto mb-4 h-12 w-12 text-accent" aria-hidden="true" />
          <h1 className="mb-2 font-display text-xl font-semibold text-foreground">
            Upgrade payment pending
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
            {state.errorMessage}
          </p>
          <button
            type="button"
            onClick={handleDecline}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Continue with current plan
          </button>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "done") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="text-center">
          <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-success" />
          <h1 className="text-xl font-bold font-display text-foreground mb-2">
            Upgrade successful
          </h1>
          <p className="text-sm text-muted-foreground">Redirecting you...</p>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (!oto || !prices) {
    // Verified, no OTO applies: waiting for the redirect to success.
    return (
      <CheckoutStatusShell width="sm">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </CheckoutStatusShell>
    );
  }

  // ─── Main OTO offer: Builder -> Elite ───

  const isProcessing = state.status === "processing";

  return (
    <CheckoutStatusShell width="md">
      <div className="relative z-[1] w-full max-w-lg">
        {/* Payment confirmed */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
            <CheckCircle2 className="h-7 w-7 text-success" />
          </div>
          <p className="text-sm font-medium text-success">Payment confirmed</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {`${state.tierName ?? "Your plan"} payment was confirmed`}
          </p>
        </div>

        {/* OTO card */}
        <div className="rounded-[var(--r-lg)] border border-border bg-card p-6 sm:p-8">
          <p className="co-eyebrow mb-4">
            <span className="co-dot" aria-hidden="true" />
            One-time offer
          </p>

          <div className="flex items-start gap-3 mb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
              <Zap className="h-5 w-5 text-accent" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-display text-foreground sm:text-xl">
                {oto.headline}
              </h1>
            </div>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed mb-5">
            {oto.description}
          </p>

          {/* Full-cadence comparison. Stripe calculates the exact proration at
              confirmation; this surface never presents the matrix delta as due now. */}
          <div className="mb-6 rounded-xl border border-border bg-background/60 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-foreground">
                Full {prices.cadenceLabel} plan difference
              </span>
              <span className="text-base font-bold text-foreground">
                {prices.fullPeriodDifference}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              VIP is {prices.vip} per {prices.cadenceLabel}. When you confirm,
              Stripe charges the exact prorated difference for time remaining in
              your current billing period.
            </p>
          </div>

          {state.errorMessage && (
            <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-xs text-destructive">
              {state.errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={handleAccept}
            disabled={isProcessing}
            className="co-cta flex w-full px-6 py-3.5 text-sm"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Confirm VIP upgrade
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDecline}
            disabled={isProcessing}
            className="mt-3 w-full py-2.5 text-center text-xs text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            No thanks, continue to my account
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] text-muted-foreground/70">
          You can always change your plan later from account settings.
        </p>
      </div>
    </CheckoutStatusShell>
  );
}

// ---------------------------------------------------------------------------
// Page wrapper
// ---------------------------------------------------------------------------

export default function UpsellPage() {
  return (
    <Suspense
      fallback={
        <CheckoutStatusShell width="sm">
          <LoadingState size="panel" />
        </CheckoutStatusShell>
      }
    >
      <UpsellContent />
    </Suspense>
  );
}
