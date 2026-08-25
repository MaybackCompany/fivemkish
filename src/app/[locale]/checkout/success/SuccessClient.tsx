"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { useLocale } from "next-intl";
import { trackMarketingEvent } from "@/lib/analytics";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import { opinlyTrack } from "@/lib/opinly-pixel";
import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  CalendarDays,
  Clock3,
  RefreshCw,
} from "@/components/icons";
import { SuccessCrossSell } from "@/components/checkout/SuccessCrossSell";
import { localizedPath } from "@/lib/member-navigation";
import { CalBookButton } from "@/components/CalEmbed";
import { DiscordRolesPanel } from "@/components/checkout/DiscordRolesPanel";
import { clearMembership, clearCartProducts } from "@/lib/cart-store";
import { CheckoutStatusShell } from "@/components/checkout/CheckoutStatusShell";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SuccessProduct {
  id: string;
  title: string;
  slug: string;
  pathTag: string | null;
  isLeadProduct?: boolean;
  outcomePromise?: string;
  ticketInstructions?: string;
  deliveryChannel?: string;
}

interface SuccessState {
  status: "loading" | "pending" | "success" | "error";
  purchaseType: "subscription" | "product" | "cart" | null;
  tierName: string | null;
  tierSlug: string | null;
  billing: string | null;
  product: SuccessProduct | null;
  purchaseCreatedAt: string | null;
  purchaseId: string | null;
  errorMessage: string | null;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function SuccessContent() {
  const locale = useLocale();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const paymentIntent = searchParams.get("payment_intent");
  const setupIntent = searchParams.get("setup_intent");
  // Stripe appends the client_secret next to the intent id; forward it so the
  // reconcile endpoint can prove we completed this checkout before guest login.
  const paymentIntentClientSecret = searchParams.get("payment_intent_client_secret");
  const setupIntentClientSecret = searchParams.get("setup_intent_client_secret");
  const freeGrant = searchParams.get("free") === "1";
  const freeTier = searchParams.get("tier");
  // Set by DiscordRolesPanel's connect button as the OAuth return marker, so we
  // auto-grant roles the instant the buyer comes back from linking Discord.
  const justLinkedDiscord = searchParams.get("discord") === "connected";

  const [state, setState] = useState<SuccessState>({
    // F13: URL params alone must never render success — a forged or failing
    // ?free=1&tier=elite must never flash "success" before verify-grant
    // actually confirms it. Both flows start loading; free-grant's fields are
    // only populated once the verify-grant fetch below returns ok:true.
    status: "loading",
    purchaseType: null,
    tierName: null,
    tierSlug: null,
    billing: null,
    product: null,
    purchaseCreatedAt: null,
    purchaseId: null,
    errorMessage: null,
  });
  const [accessReady, setAccessReady] = useState(false);

  useEffect(() => {
    // Free-grant flow: the grant happens server-side in /api/billing/intent,
    // but URL params alone must never render success (anyone could craft
    // ?free=1&tier=elite). Verify the session user actually holds the access
    // before flipping to "success" — a failed fetch must show the error UI,
    // never silently keep the page spinning forever or render success.
    if (freeGrant) {
      const verifyFailedMessage =
        "We could not verify this purchase. If you just completed checkout, refresh in a moment or contact support.";
      fetch(`/api/billing/verify-grant?tier=${encodeURIComponent(freeTier ?? "")}`)
        .then((r) => r.json())
        .then((d: { ok?: boolean; tierName?: string | null }) => {
          if (d?.ok) {
            setState((prev) => ({
              ...prev,
              status: "success",
              purchaseType: "subscription",
              tierName:
                (d.tierName
                  ? publicOfferLabelForLegacyPlanLabel(d.tierName)
                  : publicOfferNameForLegacyTier(freeTier)),
              tierSlug: freeTier,
              billing: "lifetime",
              purchaseCreatedAt: new Date().toISOString(),
            }));
          } else {
            setState((prev) => ({
              ...prev,
              status: "error",
              errorMessage: verifyFailedMessage,
            }));
          }
        })
        .catch(() => {
          setState((prev) => ({
            ...prev,
            status: "error",
            errorMessage: verifyFailedMessage,
          }));
        });
      return;
    }

    // Resolve which reconciliation endpoint to hit based on the redirect query.
    // Stripe appends `payment_intent` / `setup_intent` after confirmPayment /
    // confirmSetup; the legacy Embedded flow used `session_id`.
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
        errorMessage: "No payment reference was found. If you were charged, contact support with your billing email.",
      }));
      return;
    }

    let cancelled = false;

    async function verify(url: string) {
      let sawPendingPayment = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
          });

          if (!res.ok) throw new Error("Failed to verify");
          const data = await res.json();

          if (data.status === "complete") {
            if (cancelled) return;
            // P0-3: buy-path funnel terminal event.
            trackMarketingEvent("purchase", {
              offer: data.tierSlug ? publicOfferNameForLegacyTier(data.tierSlug) ?? undefined : undefined,
              purchase_type: data.purchaseType ?? null,
              tier: data.tierSlug ?? null,
              billing: data.billing ?? null,
              product: data.product?.slug ?? null,
              purchase_id: data.purchaseId ?? null,
              source: "checkout-success",
              current_path: window.location.pathname,
            });
            // Opinly revenue. externalEventId is the Stripe PaymentIntent id,
            // the same key the webhook sends server-side — matching ids collapse
            // to ONE event, so a buyer who closes the tab before this page
            // renders is still counted (the webhook path), and one who does see
            // it is not double counted. `value` is already in major units.
            if (data.orderId && typeof data.value === "number" && data.currency) {
              opinlyTrack(
                "purchase",
                { value: data.value, currency: data.currency },
                { externalEventId: data.orderId },
              );
            }
            setState((prev) => ({
              ...prev,
              status: "success",
              purchaseType: data.purchaseType,
              tierName: data.tierName
                ? publicOfferLabelForLegacyPlanLabel(data.tierName)
                : null,
              tierSlug: data.tierSlug ?? null,
              billing: data.billing ?? null,
              product: data.product ?? null,
              purchaseCreatedAt: data.purchaseCreatedAt ?? null,
              purchaseId: data.purchaseId ?? null,
            }));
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
          // Will retry if attempts remain
        }

        if (attempt < 2) {
          setState((prev) => ({
            ...prev,
            errorMessage: "Processing your payment...",
          }));
          await new Promise((r) => setTimeout(r, 2000));
        }
      }

      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        status: sawPendingPayment ? "pending" : "error",
        errorMessage: sawPendingPayment
          ? "Stripe is still processing this payment. We have not marked the purchase complete or activated access yet."
          : "We could not verify the payment. If you were charged, contact support with your billing email.",
      }));
    }

    void verify(verifyUrl);
    return () => {
      cancelled = true;
    };
  }, [
    sessionId,
    paymentIntent,
    setupIntent,
    paymentIntentClientSecret,
    setupIntentClientSecret,
    freeGrant,
    freeTier,
  ]);

  // Basket lines never survive their own purchase (docs/DECISIONS.md
  // "Marketplace" basket-scope lock): a subscription/tier success clears the
  // membership line (leg-2, or a standalone tier buy); a cart success clears
  // the product lines. Combo leg 1's INLINE success also clears via
  // CheckoutClient's onSuccess — this covers the 3DS-redirect path too, and
  // is a no-op if that already ran.
  useEffect(() => {
    if (state.status !== "success") return;
    if (state.purchaseType === "subscription") clearMembership();
    else if (state.purchaseType === "cart") clearCartProducts();
  }, [state.status, state.purchaseType]);

  useEffect(() => {
    if (state.status !== "success" || state.purchaseType !== "subscription") {
      return;
    }
    let cancelled = false;
    fetch("/api/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((viewer: { isMember?: boolean } | null) => {
        if (!cancelled) setAccessReady(viewer?.isMember === true);
      })
      .catch(() => {
        if (!cancelled) setAccessReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [state.status, state.purchaseType]);

  // ─── Loading ───

  if (state.status === "loading") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="relative z-[1] text-center">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-accent" />
          <p className="text-sm text-muted-foreground">Verifying your payment...</p>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "pending") {
    return (
      <CheckoutStatusShell surface>
          <div className="text-center">
            <Clock3 className="mx-auto mb-4 h-11 w-11 text-accent" aria-hidden="true" />
            <h1 className="mb-2 font-display text-xl font-semibold text-foreground">
              Payment pending
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
              {state.errorMessage}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Check again
              </button>
              <a
                href={localizedPath(locale, "/checkout")}
                className="inline-flex h-11 items-center justify-center rounded-[var(--r-ctl)] border border-border px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Return to checkout
              </a>
            </div>
          </div>
      </CheckoutStatusShell>
    );
  }

  // ─── Error ───

  if (state.status === "error") {
    return (
      <CheckoutStatusShell surface>
          <div className="text-center">
            <AlertCircle className="mx-auto mb-4 h-11 w-11 text-destructive/70" />
            <h1 className="mb-2 font-display text-xl font-bold text-foreground">
              Verification issue
            </h1>
            <p className="mb-6 text-sm text-muted-foreground">{state.errorMessage}</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <a
                href={localizedPath(locale, "/#pricing")}
                className="inline-flex h-11 items-center justify-center rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Try again
              </a>
              <a
                href={localizedPath(locale, "/dashboard")}
                className="inline-flex h-11 items-center justify-center rounded-[var(--r-ctl)] border border-border px-6 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Go to Dashboard
              </a>
            </div>
          </div>
      </CheckoutStatusShell>
    );
  }

  // Enterprise dev-hours buyers also get a kickoff-call prompt.
  const isEnterprise =
    state.tierSlug === "enterprise" ||
    searchParams.get("kind") === "enterprise_hours" ||
    searchParams.get("hours") != null;

  const enterpriseKickoff = isEnterprise ? (
    <div className="rounded-2xl border border-accent/30 bg-[var(--accent-tint)] p-5 text-left sm:p-6">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-4 w-4 text-accent" aria-hidden="true" />
        <span className="text-sm font-semibold text-foreground">Book your kickoff call</span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Grab a time and we scope the build with you. The sooner we talk, the
        sooner your dev hours start working.
      </p>
      <CalBookButton className="mt-3 inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover">
        <CalendarDays className="h-4 w-4" />
        Book the kickoff call
      </CalBookButton>
    </div>
  ) : null;

  // ─── Success: Product ───

  if (state.purchaseType === "product") {
    const productTitle = state.product?.title ?? "Your purchase";
    const isTicket = state.product?.deliveryChannel === "ticket" && state.purchaseId;

    return (
      <CheckoutStatusShell surface>
          <div className="text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--success-tint)] ring-1 ring-[var(--success)]/30">
              <CheckCircle2 className="h-7 w-7 text-[var(--success)]" />
            </div>
            <h1 className="mb-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Payment confirmed
            </h1>
            <p className="text-[15px] text-muted-foreground">
              We received your payment for{" "}
              <span className="font-semibold text-foreground">{productTitle}</span>.
              Your account shows the current fulfillment status.
            </p>

            <a
              href={
                isTicket
                  ? localizedPath(locale, `/services/tickets?p=${state.purchaseId}`)
                  : localizedPath(locale, "/account/purchases")
              }
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {isTicket ? "Open your ticket" : "View purchase status"}
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-7 space-y-5">
            <DiscordRolesPanel tierName={state.tierName} autoClaim={justLinkedDiscord} />

            {enterpriseKickoff}

            <div className="rounded-2xl border border-border/70 bg-[var(--surface-2)]/60 p-5 text-left">
              <div className="mb-1.5 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Did you know?
                </span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Membership and VIP are separate plans. Review the current access,
                support, and billing details before choosing one.{" "}
                <a
                  href={localizedPath(locale, "/#pricing")}
                  className="font-medium text-accent underline underline-offset-2 transition-colors hover:text-accent-hover"
                >
                  Explore plans
                </a>
              </p>
            </div>
          </div>
      </CheckoutStatusShell>
    );
  }

  // ─── Success: Cart (multi-item one-time order, no membership) ───

  if (state.purchaseType === "cart") {
    return (
      <CheckoutStatusShell surface>
          <div className="text-center">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--success-tint)] ring-1 ring-[var(--success)]/30">
              <CheckCircle2 className="h-7 w-7 text-[var(--success)]" />
            </div>
            <h1 className="mb-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Payment confirmed
            </h1>
            <p className="text-[15px] text-muted-foreground">
              We received your order. Open Purchases to see each item&apos;s current
              fulfillment status.
            </p>

            <a
              href={localizedPath(locale, "/account/purchases")}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View your purchases
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-7 space-y-5">
            <DiscordRolesPanel autoClaim={justLinkedDiscord} />

            <div className="rounded-2xl border border-border/70 bg-[var(--surface-2)]/60 p-5 text-left">
              <div className="mb-1.5 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Did you know?
                </span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Membership and VIP are separate plans. Review the current access,
                support, and billing details before choosing one.{" "}
                <a
                  href={localizedPath(locale, "/#pricing")}
                  className="font-medium text-accent underline underline-offset-2 transition-colors hover:text-accent-hover"
                >
                  Explore plans
                </a>
              </p>
            </div>
          </div>
      </CheckoutStatusShell>
    );
  }

  // ─── Success: Subscription ───

  if (state.purchaseType === "subscription" && !accessReady) {
    return (
      <CheckoutStatusShell surface>
        <div className="text-center">
          <Clock3 className="mx-auto mb-4 h-11 w-11 text-accent" aria-hidden="true" />
          <h1 className="mb-2 font-display text-xl font-semibold text-foreground">
            Payment confirmed. Access is still provisioning.
          </h1>
          <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
            Stripe confirmed your payment, but member access is not ready yet.
            Nothing else is required from you.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Check access again
          </button>
        </div>
      </CheckoutStatusShell>
    );
  }

  const tierDisplay =
    state.tierSlug === "elite"
      ? "VIP"
      : state.tierSlug === "pro"
        ? "Membership"
        : state.tierName
          ? publicOfferLabelForLegacyPlanLabel(state.tierName)
          : "your plan";
  const nextSteps = [
    "Review your current plan in Account",
    "Open School when access appears",
    "Connect Discord to sync eligible roles",
  ];

  return (
    <CheckoutStatusShell surface>
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--success-tint)] ring-1 ring-[var(--success)]/30">
            <CheckCircle2 className="h-7 w-7 text-[var(--success)]" />
          </div>
          <h1 className="mb-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-[32px]">
            Payment confirmed
          </h1>
          <p className="text-[15px] text-muted-foreground">
            Stripe confirmed your <span className="font-semibold text-foreground">{tierDisplay}</span> payment.
            Your account is the source of truth while access finishes provisioning.
          </p>
        </div>

        {/* Required: connect Discord + auto-grant roles */}
        <div className="mt-7">
          <DiscordRolesPanel tierName={state.tierName} autoClaim={justLinkedDiscord} />
        </div>

        {/* Primary continue actions */}
        <div className="mt-6 flex flex-col items-center gap-3">
          <a
            href={localizedPath(locale, "/onboarding")}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent px-6 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto sm:px-8"
          >
            Start your journey
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        {enterpriseKickoff && <div className="mt-6">{enterpriseKickoff}</div>}

        {/* Operational next steps. Plan claims live on the plan/account source of truth. */}
        <div className="mt-7 rounded-2xl border border-border/70 bg-[var(--surface-2)]/60 p-5 text-left sm:p-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Next steps
          </p>
          <div className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
            {nextSteps.map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm text-foreground">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* One cross-sell, no carousel */}
        <div className="mt-5">
          <SuccessCrossSell locale={locale} />
        </div>
    </CheckoutStatusShell>
  );
}

// ---------------------------------------------------------------------------
// Page wrapper
// ---------------------------------------------------------------------------

export default function SuccessPage() {
  return (
    <Suspense
      fallback={
        <CheckoutStatusShell width="sm">
          <LoadingState size="panel" className="relative z-[1]" />
        </CheckoutStatusShell>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
