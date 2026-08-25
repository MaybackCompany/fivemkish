"use client";

import {
  Elements,
  PaymentElement,
  ExpressCheckoutElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type {
  Stripe as StripeJs,
  StripeElementLocale,
} from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Lock, Loader2 } from "@/components/icons";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { getQuasarStripeAppearance } from "@/lib/stripe-appearance";
import { trackEvent } from "@/lib/analytics";
import { withIntentReturnParams } from "./intent-return-url";
import {
  intentConfirmationProblem,
  intentWasCanceled,
} from "./payment-confirmation";

// ---------------------------------------------------------------------------
// Stripe.js loader (singleton across the app)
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

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type IntentType = "payment" | "setup";

export interface PaymentUiState {
  ready: boolean;
  submitting: boolean;
}

export interface CheckoutPaymentFormProps {
  clientSecret: string;
  intentType: IntentType;
  returnUrl: string;
  stripeLocale?: string;
  submitLabel?: string;
  /** Shown small under the submit button. Something like "$54.99 billed today" */
  submitCaption?: string;
  /** Called when confirm succeeds without a redirect (rare, kept for safety). */
  onSuccess?: () => void;
  /** id on the <form>, lets an external CTA (mobile sticky bar) submit it. */
  formId?: string;
  /** Mirrors ready/submitting to the parent so external CTAs stay in sync. */
  onUiStateChange?: (state: PaymentUiState) => void;
  /**
   * Decline rescue (Wealthsimple pattern). When a Whop plan exists for this
   * purchase the parent passes a switch action; the error alert then offers
   * "Try another way to pay". Without it the rescue re-focuses the express
   * pay row. Form state is preserved either way, never a reload.
   */
  altPay?: { label: string; onSelect: () => void } | null;
  /** Quiet method strip (Card, Apple Pay, Google Pay, Link) for recurring. */
  showMethodStrip?: boolean;
  /** Prevent confirmation while server-side pricing or promo validation is pending. */
  blocked?: boolean;
}

// ---------------------------------------------------------------------------
// Outer wrapper, provides the Elements context
// ---------------------------------------------------------------------------

/** Read the live site theme so the embedded Stripe iframe matches the page. */
function useSiteTheme(): "light" | "dark" {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  useEffect(() => {
    const read = () => {
      const el = document.documentElement;
      const isDark =
        el.classList.contains("dark") || el.getAttribute("data-theme") === "dark";
      setTheme(isDark ? "dark" : "light");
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

export function CheckoutPaymentForm(props: CheckoutPaymentFormProps) {
  const theme = useSiteTheme();
  const appearance = useMemo(() => getQuasarStripeAppearance(theme), [theme]);
  const stripe = getStripePromise();

  return (
    <Elements
      key={`${props.clientSecret}-${theme}`}
      stripe={stripe}
      options={{
        clientSecret: props.clientSecret,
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
// Inner form, has access to useStripe / useElements
// ---------------------------------------------------------------------------

function InnerForm({
  intentType,
  returnUrl,
  submitLabel = "Complete secure payment",
  submitCaption,
  onSuccess,
  formId,
  onUiStateChange,
  altPay = null,
  blocked = false,
}: CheckoutPaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();

  const [submitting, setSubmitting] = useState(false);
  const [expressReady, setExpressReady] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [intentCanceled, setIntentCanceled] = useState(false);
  const expressRowRef = useRef<HTMLDivElement | null>(null);

  // Reset loading states on unmount / client secret swap
  useEffect(() => {
    return () => {
      setSubmitting(false);
    };
  }, []);

  const handleConfirm = useCallback(
    async (e?: FormEvent) => {
      if (e) e.preventDefault();
      if (!stripe || !elements || submitting || blocked || intentCanceled) return;

      setSubmitting(true);
      setErrorMessage(null);
      // Funnel step: buyer submitted payment info (card path).
      trackEvent("add_payment_info", { method: "card" });

      // Let Elements validate inputs first (Stripe recommends this before confirm)
      const submitResult = await elements.submit();
      if (submitResult.error) {
        setSubmitting(false);
        setErrorMessage(
          submitResult.error.message ?? "Please review your information.",
        );
        return;
      }

      const result =
        intentType === "setup"
          ? await stripe.confirmSetup({
              elements,
              confirmParams: { return_url: returnUrl },
              redirect: "if_required",
            })
          : await stripe.confirmPayment({
              elements,
              confirmParams: { return_url: returnUrl },
              redirect: "if_required",
            });

      if (result.error) {
        setErrorMessage(
          result.error.message ??
            "We couldn't complete the payment. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      const confirmationProblem = intentConfirmationProblem(result);
      if (confirmationProblem) {
        if (intentWasCanceled(result)) setIntentCanceled(true);
        setErrorMessage(confirmationProblem);
        setSubmitting(false);
        return;
      }

      // Inline success (no 3DS redirect): append the intent id ourselves so the
      // success page can reconcile — Stripe only appends it on a real redirect.
      if (onSuccess) onSuccess();
      window.location.href = withIntentReturnParams(returnUrl, result);
    },
    [stripe, elements, submitting, blocked, intentCanceled, intentType, returnUrl, onSuccess],
  );

  const handleExpressConfirm = useCallback(async () => {
    // ExpressCheckoutElement triggers its own confirm via onConfirm.
    // It handles the confirm call internally when we call confirm(options) below.
    if (!stripe || !elements || submitting || blocked || intentCanceled) return;

    setSubmitting(true);
    setErrorMessage(null);
    // Funnel step: buyer submitted payment info (wallet / express path).
    trackEvent("add_payment_info", { method: "express" });

    const submitResult = await elements.submit();
    if (submitResult.error) {
      setSubmitting(false);
      setErrorMessage(
        submitResult.error.message ?? "Please review your information.",
      );
      return;
    }

    const result =
      intentType === "setup"
        ? await stripe.confirmSetup({
            elements,
            confirmParams: { return_url: returnUrl },
            redirect: "if_required",
          })
        : await stripe.confirmPayment({
            elements,
            confirmParams: { return_url: returnUrl },
            redirect: "if_required",
          });

    if (result.error) {
      setErrorMessage(
        result.error.message ?? "Payment failed. Please try another method.",
      );
      setSubmitting(false);
      return;
    }

    const confirmationProblem = intentConfirmationProblem(result);
    if (confirmationProblem) {
      if (intentWasCanceled(result)) setIntentCanceled(true);
      setErrorMessage(confirmationProblem);
      setSubmitting(false);
      return;
    }

    if (onSuccess) onSuccess();
    window.location.href = withIntentReturnParams(returnUrl, result);
  }, [stripe, elements, submitting, blocked, intentCanceled, intentType, returnUrl, onSuccess]);

  const isReady =
    paymentReady &&
    Boolean(stripe) &&
    Boolean(elements) &&
    !blocked &&
    !intentCanceled;

  // Mirror ready/submitting up so an external CTA (mobile bar) stays in sync.
  useEffect(() => {
    onUiStateChange?.({ ready: isReady, submitting });
  }, [isReady, submitting, onUiStateChange]);

  // Decline rescue: never a dead end. Switch to the alternate rail when one
  // exists; otherwise pull focus back to the express pay row (or the form).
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
      {/* ---------- Express Checkout (Apple / Google / Link) ---------- */}
      <div
        ref={expressRowRef}
        tabIndex={-1}
        aria-disabled={blocked}
        className={`rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-opacity duration-200 ${
          expressReady && !blocked ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <ExpressCheckoutElement
          onReady={(event) => {
            // Show the express row if ANY wallet is available. Google Pay was
            // omitted here before, which hid the whole row (and the GPay button)
            // on Chrome where Apple Pay / Link aren't present.
            const methods = event.availablePaymentMethods;
            const hasAny = methods
              ? Object.values(methods).some(Boolean)
              : false;
            setExpressReady(hasAny);
          }}
          onConfirm={handleExpressConfirm}
          options={{
            // Enable Google Pay express button (Android/Chrome-heavy audience).
            // Stripe only renders it when the buyer is actually eligible.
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

      {/* ---------- Payment Element (card + alternatives) ---------- */}
      <div
        aria-disabled={blocked}
        className={`relative min-h-[280px] ${blocked ? "pointer-events-none opacity-60" : ""}`}
      >
        {!paymentReady && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2
              className="h-5 w-5 animate-spin text-muted-foreground"
              strokeWidth={1.5}
            />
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

      {/* ---------- Error + decline rescue ---------- */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-[10px] border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <p>{errorMessage}</p>
          <p className="mt-1 text-xs text-destructive/80">
            {intentCanceled
              ? "This secure payment session ended. Refresh it before trying again."
              : "Your details are saved. You can retry, or pay a different way."}
          </p>
          {intentCanceled && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-[12px] font-semibold text-foreground transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Refresh secure payment
            </button>
          )}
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

      {/* ---------- Submit ---------- */}
      <button
        type="submit"
        disabled={!isReady || submitting}
        className="co-cta w-full px-6 py-3.5 text-[15px]"
      >
        {blocked ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" strokeWidth={2} />
            <span>Validating promo…</span>
          </>
        ) : submitting ? (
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

      {blocked ? (
        <p className="text-center text-xs text-muted-foreground" role="status">
          We verify the code and eligible plan before payment.
        </p>
      ) : submitCaption ? (
        <p className="text-center text-xs text-muted-foreground">
          {submitCaption}
        </p>
      ) : null}

    </form>
  );
}
