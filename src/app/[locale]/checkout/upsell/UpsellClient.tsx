"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import {
  Loader2,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { normalizePath, type UserPath } from "@/lib/user-path";
import { trackEvent } from "@/lib/analytics";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency, type Tier1Currency } from "@/i18n/config";
import {
  PRICING,
  formatMinorUnits,
  localizedAddonMinor,
} from "@/lib/pricing-matrix";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Path = UserPath;

interface UpsellState {
  status: "loading" | "ready" | "processing" | "error" | "done";
  purchaseType: "subscription" | "product" | null;
  tierName: string | null;
  tierSlug: string | null;
  billing: string | null;
  mode: string | null; // "subscription" | "payment" | "setup"
  product: { id: string; title: string; slug: string; pathTag: string | null } | null;
  /** User's chosen niche, drives tailored upsell copy. */
  path: Path | null;
  errorMessage: string | null;
}

// ---------------------------------------------------------------------------
// Founder-locked one-time offer (Builder buyer -> Elite)
//
// Single OTO, by design: a Builder buyer upgrades to Elite for the proration
// difference this month, then the full Elite price renews. Plus a free starter
// kit (worth EUR 49) as a bonus this month. Every amount is rendered from the
// PRICING matrix in the buyer's resolved currency. NEVER a hardcoded "$xx.xx".
// The charge is owned by /api/billing/upsell (upgrade_tier proration), so this
// surface only displays and routes; it never sets an amount.
// ---------------------------------------------------------------------------

const STARTER_KIT_USD_MINOR = 4900; // EUR 49 starter kit, localized for display only.

interface EliteOto {
  headline: string;
  description: string;
}

/* Path-aware Builder -> Elite copy. The price framing is constant and built
 * from the matrix below; only the value narrative shifts to the buyer's niche. */
const ELITE_OTO_BY_PATH: Record<Path, EliteOto> = {
  server_owner: {
    headline: "Launch a server players stay in, with our team in your corner",
    description:
      "Builder gives you the lessons and the Dev Help channel. Elite adds a kickoff roadmap call, a personalized roadmap plus a Server X-Ray of your build, a private ticket lane to the team, 15% off Quasar Store scripts, 10% member pricing in our store, monthly cohorts, and a month of free VPS hosting.",
  },
  developer: {
    headline: "Ship scripts with expert eyes on every move",
    description:
      "Builder gives you the lessons. Elite adds a private ticket lane for your code questions, a yearly expert Script Review, monthly cohorts with the replay library, 15% off Quasar Store scripts and 10% member pricing in our store, from the team behind 60,000 scripts sold.",
  },
};

// ---------------------------------------------------------------------------
// Shared shell
// ---------------------------------------------------------------------------

function CenterShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function UpsellContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { currency } = useCurrency();

  // The buyer's resolved display currency. Mirrors PricingPaths/CheckoutClient:
  // a tier-1 currency drives a real matrix row; anything else falls back to USD
  // so every shown price has a charged twin in Stripe currency_options.
  const displayCurrency: Tier1Currency = isTier1Currency(currency)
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
  const successQuery = paymentIntent
    ? `payment_intent=${paymentIntent}`
    : setupIntent
      ? `setup_intent=${setupIntent}`
      : sessionId
        ? `session_id=${sessionId}`
        : "";

  const [state, setState] = useState<UpsellState>({
    status: "loading",
    purchaseType: null,
    tierName: null,
    tierSlug: null,
    billing: null,
    mode: null,
    product: null,
    path: null,
    errorMessage: null,
  });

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
              tierName: data.tierName ?? null,
              tierSlug: data.tierSlug ?? null,
              billing: data.billing ?? null,
              mode: data.mode ?? null,
              product: data.product ?? null,
              path: resolvedPath,
              errorMessage: null,
            });
            return;
          }
        } catch {
          // Retry while attempts remain.
        }
        if (attempt < 2) await new Promise((r) => setTimeout(r, 2000));
      }

      if (!cancelled) {
        setState((prev) => ({
          ...prev,
          status: "error",
          errorMessage:
            "Your payment is being processed. If you were charged, your account will be activated within a few minutes. Check your email for confirmation.",
        }));
      }
    }

    verify(verifyUrl);
    return () => {
      cancelled = true;
    };
  }, [paymentIntent, setupIntent, sessionId]);

  // Resolve the founder-locked OTO. ONLY Builder (pro) buyers see it: upgrade to
  // Elite. Everyone else continues to success. No decoy ladder, no hardcoded
  // prices. Product buyers hold no Builder subscription to prorate against, so
  // they are out of scope for the locked upgrade.
  // The accept path now works on the live Elements rail: the upsell route
  // resolves the buyer's subscription from the payment/setup_intent (see
  // handleUpgradeTierFromIntent), so a sessionId is no longer required. We still
  // require SOME purchase identifier so a stray "ready" state can't offer an OTO
  // with nothing to charge against.
  const showEliteOto =
    state.status === "ready" &&
    state.tierSlug === "pro" &&
    (!!paymentIntent || !!setupIntent || !!sessionId);
  const oto: EliteOto | null = showEliteOto
    ? ELITE_OTO_BY_PATH[state.path ?? "server_owner"]
    : null;

  // All prices read from the matrix in the buyer's currency (display == charged).
  const prices = useMemo(() => {
    const eliteMonthly = PRICING.elite.monthly[displayCurrency];
    const builderMonthly = PRICING.pro.monthly[displayCurrency];
    // "Pay only the difference this month": the proration the upgrade endpoint
    // applies. Display estimate only. Stripe computes the exact proration.
    const diffThisMonth = Math.max(0, eliteMonthly - builderMonthly);
    const starterKit = localizedAddonMinor(STARTER_KIT_USD_MINOR, displayCurrency);
    return {
      eliteMonthly: formatMinorUnits(eliteMonthly, displayCurrency),
      diffThisMonth: formatMinorUnits(diffThisMonth, displayCurrency),
      starterKit: formatMinorUnits(starterKit, displayCurrency),
    };
  }, [displayCurrency]);

  // If no OTO applies, go straight to success once verified.
  useEffect(() => {
    if (state.status === "ready" && !oto) {
      router.replace(`/checkout/success?${successQuery}`);
    }
  }, [state.status, oto, router, successQuery]);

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

      const data = await res.json();

      if (!res.ok) {
        if (data.redirect) {
          router.push(data.redirect);
          return;
        }
        throw new Error(data.error || "Failed to process upgrade");
      }

      setState((prev) => ({ ...prev, status: "done" }));
      setTimeout(() => {
        router.push(`/checkout/success?${successQuery}&upsell=accepted`);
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
    router.push(`/checkout/success?${successQuery}`);
  };

  // ─── Render states ───

  if (state.status === "loading") {
    return (
      <CenterShell>
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-accent" />
          <p className="text-sm text-muted-foreground">Verifying your payment...</p>
        </div>
      </CenterShell>
    );
  }

  if (state.status === "error") {
    return (
      <CenterShell>
        <div className="w-full max-w-md text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive/60" />
          <h1 className="text-xl font-bold font-display text-foreground mb-2">
            Something went wrong
          </h1>
          <p className="text-sm text-muted-foreground mb-6">{state.errorMessage}</p>
          <a
            href="/#pricing"
            className="inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Try again
          </a>
        </div>
      </CenterShell>
    );
  }

  if (state.status === "done") {
    return (
      <CenterShell>
        <div className="text-center">
          <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-success" />
          <h1 className="text-xl font-bold font-display text-foreground mb-2">
            Upgrade successful
          </h1>
          <p className="text-sm text-muted-foreground">Redirecting you...</p>
        </div>
      </CenterShell>
    );
  }

  if (!oto) {
    // Verified, no OTO applies: waiting for the redirect to success.
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  // ─── Main OTO offer: Builder -> Elite ───

  const isProcessing = state.status === "processing";

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center px-4 sm:px-6">
      <div className="co-bg-grid" aria-hidden="true" />
      <div className="co-spotlight" aria-hidden="true" />
      <div className="relative z-[1] w-full max-w-lg">
        {/* Payment confirmed */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
            <CheckCircle2 className="h-7 w-7 text-success" />
          </div>
          <p className="text-sm font-medium text-success">Payment confirmed</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {`${state.tierName ?? "Your plan"} membership is active`}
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

          {/* Price framing, all rendered from the matrix in the buyer's currency.
              Pay only the difference this month, then the full Elite price renews. */}
          <div className="mb-6 rounded-xl border border-border bg-background/60 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-foreground">Pay only the difference this month</span>
              <span className="text-base font-bold text-foreground">{prices.diffThisMonth}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Then {prices.eliteMonthly}/mo. Cancel anytime, no lock-in.
            </p>
            <div className="mt-3 flex items-start gap-2 border-t border-border pt-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <p className="text-xs text-foreground">
                Free starter kit included this month, worth {prices.starterKit}. Full price after month 1.
              </p>
            </div>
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
                {`Yes, upgrade to Elite (${prices.diffThisMonth} today)`}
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page wrapper
// ---------------------------------------------------------------------------

export default function UpsellPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <LoadingState size="panel" />
        </div>
      }
    >
      <UpsellContent />
    </Suspense>
  );
}

