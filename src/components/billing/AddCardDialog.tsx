"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe as StripeJs } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/LoadingState";
import { getQuasarStripeAppearance } from "@/lib/stripe-appearance";
import { readApiError } from "./billing-hub-types";

let stripePromise: Promise<StripeJs | null> | null = null;

function getStripePromise(): Promise<StripeJs | null> {
  if (!stripePromise) {
    const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    if (!key) return Promise.resolve(null);
    stripePromise = loadStripe(key);
  }
  return stripePromise;
}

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

interface AddCardDialogProps {
  open: boolean;
  returnUrl: string;
  onClose: () => void;
  onAdded: () => void;
}

/**
 * Themed add-card dialog: SetupIntent + PaymentElement using the same sRGB
 * appearance mirrors as checkout. Radix Dialog traps focus and restores it
 * to the trigger on close.
 */
export function AddCardDialog({ open, returnUrl, onClose, onAdded }: AddCardDialogProps) {
  const theme = useSiteTheme();
  const appearance = useMemo(() => getQuasarStripeAppearance(theme), [theme]);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setClientSecret(null);
      setSetupError(null);
      return;
    }
    let cancelled = false;
    async function createIntent() {
      try {
        const res = await fetch("/api/billing/payment-methods/setup-intent", {
          method: "POST",
        });
        const data: unknown = await res.json();
        if (!res.ok) {
          throw new Error(readApiError(data, "Could not start card setup."));
        }
        const secret =
          typeof data === "object" && data !== null && "clientSecret" in data
            ? String((data as { clientSecret: unknown }).clientSecret)
            : null;
        if (!cancelled) {
          if (secret) setClientSecret(secret);
          else setSetupError("Could not start card setup.");
        }
      } catch (err) {
        if (!cancelled) {
          setSetupError(
            err instanceof Error ? err.message : "Could not start card setup.",
          );
        }
      }
    }
    createIntent();
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-md rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="font-display">Add a card</DialogTitle>
          <DialogDescription>
            Saved securely with Stripe. We never see or store the card number.
          </DialogDescription>
        </DialogHeader>

        {setupError ? (
          <p className="text-sm text-destructive" role="alert">
            {setupError}
          </p>
        ) : clientSecret ? (
          <Elements
            key={`${clientSecret}-${theme}`}
            stripe={getStripePromise()}
            options={{ clientSecret, appearance, loader: "auto" }}
          >
            <AddCardForm returnUrl={returnUrl} onAdded={onAdded} />
          </Elements>
        ) : (
          <LoadingState size="inline" label="Loading card form..." />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface AddCardFormProps {
  returnUrl: string;
  onAdded: () => void;
}

function AddCardForm({ returnUrl, onAdded }: AddCardFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [ready, setReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      if (!stripe || !elements || submitting) return;
      setSubmitting(true);
      setErrorMessage(null);

      const submitResult = await elements.submit();
      if (submitResult.error) {
        setErrorMessage(
          submitResult.error.message ?? "Please review your card details.",
        );
        setSubmitting(false);
        return;
      }

      const result = await stripe.confirmSetup({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });

      if (result.error) {
        setErrorMessage(
          result.error.message ?? "We could not save this card. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      onAdded();
    },
    [stripe, elements, submitting, returnUrl, onAdded],
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="relative min-h-[180px]">
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2
              className="h-5 w-5 motion-safe:animate-spin text-muted-foreground"
              aria-hidden
            />
          </div>
        )}
        <PaymentElement
          onReady={() => setReady(true)}
          options={{ layout: { type: "tabs", defaultCollapsed: false } }}
        />
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={!ready || !stripe || submitting}
        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden />
            Saving card...
          </>
        ) : (
          "Save card"
        )}
      </button>
    </form>
  );
}

