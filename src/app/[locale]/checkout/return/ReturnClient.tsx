"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";
import { useCurrency } from "@/providers/CurrencyProvider";
import { Clock3, RefreshCw } from "@/components/icons";
import { CheckoutStatusShell } from "@/components/checkout/CheckoutStatusShell";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

// ─── Types ───────────────────────────────────────────────────

interface ProductInfo {
  id: string;
  title: string;
  slug: string;
  pathTag: string | null;
}

interface RecommendedProduct {
  title: string;
  slug: string;
  outcomePromise: string;
  price: number;
}

interface ReturnState {
  status: "loading" | "pending" | "success" | "error";
  purchaseType: "subscription" | "product" | null;
  tierName: string | null;
  product: ProductInfo | null;
  recommendation: RecommendedProduct | null;
  accessReady: boolean;
  errorMessage: string | null;
}

// ─── Main Content ────────────────────────────────────────────

function CheckoutReturnContent() {
  const locale = useLocale();
  const { format } = useCurrency();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  const [state, setState] = useState<ReturnState>({
    status: "loading",
    purchaseType: null,
    tierName: null,
    product: null,
    recommendation: null,
    accessReady: false,
    errorMessage: null,
  });

  useEffect(() => {
    if (!sessionId) {
      setState((prev) => ({
        ...prev,
        status: "error",
        errorMessage:
          "No payment reference was found. If you were charged, contact support with your billing email.",
      }));
      return;
    }

    async function checkStatus() {
      try {
        // Fetch checkout verification, live access, and products in parallel.
        const [checkoutRes, meRes, productsRes] = await Promise.all([
          fetch(`/api/billing/checkout/return?session_id=${sessionId}`, {
            headers: { Accept: "application/json" },
          }),
          fetch("/api/me").catch(() => null),
          fetch("/api/products").catch(() => null),
        ]);

        if (!checkoutRes.ok) throw new Error("Failed to verify payment");
        const checkout = await checkoutRes.json();
        const viewer = meRes?.ok ? await meRes.json() : null;

        if (checkout.status !== "complete") {
          const isPending = ["open", "pending", "processing"].includes(
            checkout.status,
          );
          setState((prev) => ({
            ...prev,
            status: isPending ? "pending" : "error",
            errorMessage: isPending
              ? "Stripe has not completed this payment yet. We have not marked the purchase successful."
              : "Your payment could not be verified. Please try again or contact support.",
          }));
          return;
        }

        // Find a recommendation for product purchases
        let recommendation: RecommendedProduct | null = null;
        if (
          checkout.purchaseType === "product" &&
          checkout.product?.pathTag &&
          productsRes?.ok
        ) {
          const allProducts = (await productsRes.json()) as Array<{
            id: string;
            title: string;
            slug: string;
            pathTag: string | null;
            outcomePromise: string;
            price: number;
            purchased: boolean;
          }>;

          const match = allProducts.find(
            (p) =>
              p.pathTag === checkout.product.pathTag &&
              p.id !== checkout.product.id &&
              !p.purchased,
          );

          if (match) {
            recommendation = {
              title: match.title,
              slug: match.slug,
              outcomePromise: match.outcomePromise,
              price: match.price,
            };
          }
        }

        setState({
          status: "success",
          purchaseType: checkout.purchaseType,
          tierName: checkout.tierName
            ? publicOfferLabelForLegacyPlanLabel(checkout.tierName)
            : null,
          product: checkout.product ?? null,
          recommendation,
          accessReady: viewer?.isMember === true,
          errorMessage: null,
        });
      } catch {
        setState((prev) => ({
          ...prev,
          status: "error",
          errorMessage:
            "Unable to verify your payment. If you were charged, please contact support.",
        }));
      }
    }

    checkStatus();
  }, [sessionId]);

  // ─── Loading ─────────────────────────────────────────────

  if (state.status === "loading") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <div className="flex flex-col items-center py-12">
            <div className="mb-4 h-8 w-8 motion-safe:animate-spin rounded-full border-2 border-muted-foreground/20 border-t-accent" />
            <p className="text-sm text-muted-foreground">
              Verifying your payment...
            </p>
          </div>
        </div>
      </CheckoutStatusShell>
    );
  }

  if (state.status === "pending") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md py-12 text-center">
          <Clock3 className="mx-auto mb-5 h-12 w-12 text-accent" aria-hidden="true" />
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

  // ─── Error ───────────────────────────────────────────────

  if (state.status === "error") {
    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <div className="py-12">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <svg
                className="h-8 w-8 text-destructive"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
            </div>

            <h1 className="text-2xl font-bold font-display text-foreground mb-2">
              Payment issue
            </h1>
            <p className="text-base text-muted-foreground mb-8">
              {state.errorMessage}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <a
                href={localizedPath(locale, "/#pricing")}
                className="inline-block rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Try again
              </a>
              <a
                href={localizedPath(locale, "/dashboard")}
                className="inline-block rounded-lg border border-border px-6 py-3 text-sm font-medium text-foreground hover:bg-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Go to Dashboard
              </a>
            </div>
          </div>
        </div>
      </CheckoutStatusShell>
    );
  }

  // ─── Success: Subscription ───────────────────────────────

  if (state.purchaseType === "subscription") {
    if (!state.accessReady) {
      return (
        <CheckoutStatusShell width="sm">
          <div className="w-full max-w-md py-12 text-center">
            <Clock3 className="mx-auto mb-5 h-12 w-12 text-accent" aria-hidden="true" />
            <h1 className="mb-2 font-display text-xl font-semibold text-foreground">
              Payment confirmed. Access is still provisioning.
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
              Nothing else is required from you. Check again in a moment.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Check access again
            </button>
          </div>
        </CheckoutStatusShell>
      );
    }
    const ctaHref = localizedPath(locale, "/onboarding");
    const ctaLabel = "Start Your Journey";

    return (
      <CheckoutStatusShell width="sm">
        <div className="w-full max-w-md text-center">
          <div className="py-12">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
              <svg
                className="h-8 w-8 text-success"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>

            <h1 className="text-2xl font-bold font-display text-foreground mb-2">
              Payment confirmed
            </h1>
            <p className="text-base text-muted-foreground mb-8">
              Stripe confirmed the payment for{" "}
              <span className="font-semibold text-foreground">
                {state.tierName ?? "subscription"}
              </span>
              . Your account shows the current provisioning state.
            </p>

            <a
              href={ctaHref}
              className="inline-block rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {ctaLabel}
            </a>
          </div>
        </div>
      </CheckoutStatusShell>
    );
  }

  // ─── Success: Product ────────────────────────────────────

  const productTitle = state.product?.title ?? "your purchase";

  return (
    <CheckoutStatusShell width="md">
      <div className="w-full max-w-lg text-center">
        <div className="py-12">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
            <svg
              className="h-8 w-8 text-success"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          <h1 className="text-2xl font-bold font-display text-foreground mb-2">
            Payment confirmed
          </h1>
          <p className="text-base text-muted-foreground mb-8">
            We received your payment for{" "}
            <span className="font-semibold text-foreground">
              {productTitle}
            </span>
            . Open Purchases to see its current fulfillment status.
          </p>

          <a
            href={localizedPath(locale, "/account/purchases")}
            className="inline-block rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            View Purchase Status
          </a>

          {/* ─── Related Product Recommendation ─────────────── */}
          {state.recommendation && (
            <div className="mt-10 rounded-xl border border-border bg-card p-5 text-left">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-3">
                Recommended Next Step
              </p>
              <h3 className="text-base font-semibold text-foreground mb-1">
                {state.recommendation.title}
              </h3>
              {state.recommendation.outcomePromise && (
                <p className="text-sm text-muted-foreground mb-3">
                  {state.recommendation.outcomePromise}
                </p>
              )}
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">
                  {format(state.recommendation.price)}
                </span>
                <a
                  href={localizedPath(locale, `/store/${state.recommendation.slug}`)}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Add This Next
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                    />
                  </svg>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </CheckoutStatusShell>
  );
}

// ─── Page Wrapper ──────────────────────────────────────────

export default function CheckoutReturnPage() {
  return (
    <Suspense
      fallback={
        <CheckoutStatusShell width="sm">
          <LoadingState size="panel" />
        </CheckoutStatusShell>
      }
    >
      <CheckoutReturnContent />
    </Suspense>
  );
}
