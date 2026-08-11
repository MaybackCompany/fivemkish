"use client";

import {
  Elements,
  PaymentElement,
  ExpressCheckoutElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe as StripeJs, StripeElementLocale } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Lock, Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { getQuasarStripeAppearance } from "@/lib/stripe-appearance";
import { trackEvent } from "@/lib/analytics";
import type { PaymentUiState } from "@/components/checkout/CheckoutPaymentForm";

// ---------------------------------------------------------------------------
// Stripe.js singleton
// ---------------------------------------------------------------------------

let stripePromise: Promise<StripeJs | null> | null = null;
function getStripePromise(): Promise<StripeJs | null> {
  if (!stripePromise) {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!key) {
      console.error("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set");
      return Promise.resolve(null);
    }
    stripePromise = loadStripe(key);
  }
  return stripePromise;
}

/**
 * Inline-success redirect: when confirm resolves WITHOUT a 3DS redirect, Stripe
 * does not append the intent id to return_url, so the success page can't
 * reconcile. Append it ourselves. (Shared logic with CheckoutPaymentForm.)
 */
function withIntentParam(
  url: string,
  result: {
    paymentIntent?: { id?: string | null } | null;
    setupIntent?: { id?: string | null } | null;
  },
): string {
  const pi = result.paymentIntent?.id;
  const si = result.setupIntent?.id;
  const pair = pi ? `payment_intent=${pi}` : si ? `setup_intent=${si}` : "";
  if (!pair) return url;
  return `${url}${url.includes("?") ? "&" : "?"}${pair}`;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Result of creating the subscription/intent at submit time. */
export interface CreatedIntent {
  clientSecret: string;
  intentType: "payment" | "setup";
}

/**
 * Outcome the parent must react to when intent creation fails or short-circuits.
 * Lets CheckoutClient keep ownership of navigation (email step, dashboard,
 * free-grant redirect) without this component importing the router.
 */
export type IntentOutcome =
  | { kind: "created"; intent: CreatedIntent }
  | { kind: "free_redirect"; url: string }
  | { kind: "need_email"; message: string }
  | { kind: "active_subscription" }
  | { kind: "error"; message: string };

export interface DeferredTierCheckoutProps {
  /** Amount in minor units for the deferred PaymentElement (display only — the
   *  real charge is set when the subscription is created on submit). */
  amount: number;
  /** ISO currency for the deferred Elements (lowercased internally). */
  currency: string;
  returnUrl: string;
  stripeLocale?: string;
  submitLabel?: string;
  submitCaption?: string;
  formId?: string;
  onUiStateChange?: (state: PaymentUiState) => void;
  altPay?: { label: string; onSelect: () => void } | null;
  /**
   * Create the subscription + return its client secret. Called ONCE, on submit,
   * so no subscription is minted while the buyer browses/changes options.
   * Returns a discriminated outcome so the parent can handle email/dashboard/
   * free-grant navigation.
   */
  createIntent: () => Promise<IntentOutcome>;
}

// ---------------------------------------------------------------------------
// Outer wrapper (deferred Elements — no clientSecret upfront)
// ---------------------------------------------------------------------------

function useSiteTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  useEffect(() => {
    const read = () => {
      const el = document.documentElement;
      setTheme(
        el.classList.contains("dark") || el.getAttribute("data-theme") === "dark"
          ? "dark"
          : "light",
      );
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => obs.disconnect();
  }, []);
  return theme;
}

export function DeferredTierCheckout(props: DeferredTierCheckoutProps) {
  const theme = useSiteTheme();
  const appearance = useMemo(() => getQuasarStripeAppearance(theme), [theme]);
  const stripe = getStripePromise();

  // Deferred mode: Stripe needs mode + amount + currency instead of a
  // clientSecret. Changing `amount` re-runs elements.update under the hood so
  // billing/promo changes reflect without re-creating anything server-side.
  return (
    <Elements
      stripe={stripe}
      options={{
        mode: "subscription",
        amount: Math.max(0, Math.round(props.amount)),
        currency: props.currency.toLowerCase(),
        appearance,
        locale: (props.stripeLocale as StripeElementLocale) ?? "auto",
        loader: "auto",
      }}
    >
      <InnerForm {...props} />
    </Elements>
  );
}

// ---------------------------------------------------------------------------
// Inner form
// ---------------------------------------------------------------------------

function InnerForm({
  returnUrl,
  submitLabel = "Complete secure payment",
  submitCaption,
  formId,
  onUiStateChange,
  altPay = null,
  createIntent,
}: DeferredTierCheckoutProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [submitting, setSubmitting] = useState(false);
  const [expressReady, setExpressReady] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const expressRowRef = useRef<HTMLDivElement | null>(null);

  // Shared confirm path for both the card form and the express (wallet) button.
  // Order is the whole point of the deferred flow: validate inputs → CREATE the
  // subscription (exactly once, here) → confirm with its client secret.
  const runConfirm = useCallback(
    async (method: "card" | "express") => {
      if (!stripe || !elements || submitting) return;
      setSubmitting(true);
      setErrorMessage(null);
      trackEvent("add_payment_info", { method });

      const submitResult = await elements.submit();
      if (submitResult.error) {
        setSubmitting(false);
        setErrorMessage(submitResult.error.message ?? "Please review your information.");
        return;
      }

      let outcome: IntentOutcome;
      try {
        outcome = await createIntent();
      } catch {
        setSubmitting(false);
        setErrorMessage("We couldn't start your payment. Please try again.");
        return;
      }

      // Non-payment outcomes: the parent owns navigation. Keep the form mounted
      // (no charge happened) except on free-grant/active-sub which navigate away.
      if (outcome.kind === "free_redirect") {
        window.location.href = outcome.url;
        return;
      }
      if (outcome.kind === "active_subscription" || outcome.kind === "need_email") {
        // Parent (CheckoutClient) reacts via createIntent's side effects
        // (router redirect / step change). Stop the spinner here.
        setSubmitting(false);
        if (outcome.kind === "need_email") setErrorMessage(outcome.message);
        return;
      }
      if (outcome.kind === "error") {
        setSubmitting(false);
        setErrorMessage(outcome.message);
        return;
      }

      const { clientSecret, intentType } = outcome.intent;
      const result =
        intentType === "setup"
          ? await stripe.confirmSetup({
              elements,
              clientSecret,
              confirmParams: { return_url: returnUrl },
              redirect: "if_required",
            })
          : await stripe.confirmPayment({
              elements,
              clientSecret,
              confirmParams: { return_url: returnUrl },
              redirect: "if_required",
            });

      if (result.error) {
        setErrorMessage(
          result.error.message ?? "We couldn't complete the payment. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      window.location.href = withIntentParam(returnUrl, result);
    },
    [stripe, elements, submitting, createIntent, returnUrl],
  );

  const handleConfirm = useCallback(
    (e?: FormEvent) => {
      if (e) e.preventDefault();
      void runConfirm("card");
    },
    [runConfirm],
  );

  const isReady = paymentReady && Boolean(stripe) && Boolean(elements);

  useEffect(() => {
    onUiStateChange?.({ ready: isReady, submitting });
  }, [isReady, submitting, onUiStateChange]);

  const handleRescue = useCallback(() => {
    trackEvent("decline_rescue_click", {
      mechanic: "decline_rescue",
      target: altPay ? "whop_tab" : "express_row",
    });
    if (altPay) {
      altPay.onSelect();
      return;
    }
    const row = expressRowRef.current;
    if (row) {
      row.scrollIntoView({ block: "center" });
      row.focus();
    }
  }, [altPay]);

  return (
    <form id={formId} onSubmit={handleConfirm} className="space-y-5">
      {/* Express (Apple Pay / Google Pay / Link) */}
      <div
        ref={expressRowRef}
        tabIndex={-1}
        className={`rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-opacity duration-200 ${
          expressReady ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <ExpressCheckoutElement
          onReady={(event) => {
            // Show the express row if ANY wallet is available — Google Pay was
            // omitted before, which hid the whole row (and the GPay button) on
            // Chrome where Apple Pay/Link aren't present.
            const methods = event.availablePaymentMethods;
            const hasAny = methods
              ? Object.values(methods).some(Boolean)
              : false;
            setExpressReady(hasAny);
          }}
          onConfirm={() => void runConfirm("express")}
          options={{
            paymentMethods: { googlePay: "auto" },
            buttonTheme: { applePay: "black" },
            buttonHeight: 48,
          }}
        />
        {expressReady && (
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-card px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                or pay with card
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Card / alternatives */}
      <div className="relative min-h-[280px]">
        {!paymentReady && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" strokeWidth={1.5} />
          </div>
        )}
        <PaymentElement
          onReady={() => setPaymentReady(true)}
          options={{
            layout: { type: "tabs", defaultCollapsed: false },
            fields: { billingDetails: { address: { country: "auto" } } },
            wallets: { applePay: "never", googlePay: "never" },
          }}
        />
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-[10px] border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <p>{errorMessage}</p>
          <p className="mt-1 text-xs text-destructive/80">
            Your details are saved. You can retry, or pay a different way.
          </p>
          {(altPay || expressReady) && (
            <button
              type="button"
              onClick={handleRescue}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-[12px] font-semibold text-foreground transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {altPay?.label ?? "Try another way to pay"}
            </button>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={!isReady || submitting}
        className="co-cta w-full px-6 py-3.5 text-[15px]"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
            <span>Processing…</span>
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" strokeWidth={2} />
            <span>{submitLabel}</span>
          </>
        )}
      </button>

      {submitCaption && (
        <p className="text-center text-xs text-muted-foreground">{submitCaption}</p>
      )}
    </form>
  );
}

