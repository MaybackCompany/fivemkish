// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  stripe: {
    confirmPayment: vi.fn(),
    confirmSetup: vi.fn(),
  },
  elements: { submit: vi.fn() },
  trackEvent: vi.fn(),
}));

vi.mock("@stripe/react-stripe-js", async () => {
  const React = await import("react");
  return {
    Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    PaymentElement: ({ onReady }: { onReady?: () => void }) => {
      React.useEffect(() => onReady?.(), [onReady]);
      return <div data-testid="payment-element" />;
    },
    ExpressCheckoutElement: () => <div data-testid="express-element" />,
    useStripe: () => mocks.stripe,
    useElements: () => mocks.elements,
  };
});
vi.mock("@stripe/stripe-js", () => ({
  loadStripe: vi.fn().mockResolvedValue(mocks.stripe),
}));
vi.mock("@/lib/analytics", () => ({ trackEvent: mocks.trackEvent }));
vi.mock("./intent-return-url", () => ({
  withIntentReturnParams: () => window.location.href,
}));

import { CheckoutPaymentForm } from "./CheckoutPaymentForm";
import { DeferredTierCheckout } from "./DeferredTierCheckout";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

async function submit() {
  const form = container.querySelector("form");
  if (!form) throw new Error("Payment form not rendered");
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_recovery";
  vi.clearAllMocks();
  mocks.elements.submit.mockResolvedValue({});
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

describe("Stripe decline and 3DS recovery", () => {
  it("does not report requires_action as success", async () => {
    const onSuccess = vi.fn();
    mocks.stripe.confirmPayment.mockResolvedValue({
      paymentIntent: {
        id: "pi_3ds",
        client_secret: "pi_3ds_secret",
        status: "requires_action",
      },
    });
    await act(async () => root.render(
      <CheckoutPaymentForm
        clientSecret="pi_3ds_secret"
        intentType="payment"
        returnUrl="http://localhost/checkout/success"
        onSuccess={onSuccess}
      />,
    ));

    await submit();

    expect(mocks.stripe.confirmPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        confirmParams: { return_url: "http://localhost/checkout/success" },
        redirect: "if_required",
      }),
    );
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "authentication",
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("keeps the card form retryable after card_declined and can then succeed", async () => {
    const onSuccess = vi.fn();
    mocks.stripe.confirmPayment
      .mockResolvedValueOnce({
        error: {
          type: "card_error",
          code: "card_declined",
          message: "Your card was declined.",
        },
        paymentIntent: { status: "requires_payment_method" },
      })
      .mockResolvedValueOnce({
        paymentIntent: {
          id: "pi_retried",
          client_secret: "pi_retried_secret",
          status: "succeeded",
        },
      });
    await act(async () => root.render(
      <CheckoutPaymentForm
        clientSecret="pi_retried_secret"
        intentType="payment"
        returnUrl="http://localhost/checkout/success"
        onSuccess={onSuccess}
      />,
    ));

    await submit();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Your card was declined.",
    );
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);

    await submit();
    expect(mocks.stripe.confirmPayment).toHaveBeenCalledTimes(2);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("does not treat requires_payment_method without an SDK error as paid", async () => {
    const onSuccess = vi.fn();
    mocks.stripe.confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_needs_card", status: "requires_payment_method" },
    });
    await act(async () => root.render(
      <CheckoutPaymentForm
        clientSecret="pi_needs_card_secret"
        intentType="payment"
        returnUrl="http://localhost/checkout/success"
        onSuccess={onSuccess}
      />,
    ));

    await submit();

    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "not accepted",
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(false);
  });

  it("invalidates a canceled standard intent before any retry", async () => {
    mocks.stripe.confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_canceled", status: "canceled" },
    });
    await act(async () => root.render(
      <CheckoutPaymentForm
        clientSecret="pi_canceled_secret"
        intentType="payment"
        returnUrl="http://localhost/checkout/success"
      />,
    ));

    await submit();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "canceled",
    );
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    expect(container.textContent).toContain("Refresh secure payment");

    await submit();
    expect(mocks.stripe.confirmPayment).toHaveBeenCalledTimes(1);
  });

  it("reuses the deferred intent when a declined card is retried", async () => {
    const createIntent = vi.fn().mockResolvedValue({
      kind: "created",
      intent: { clientSecret: "pi_deferred_secret", intentType: "payment" },
    });
    mocks.stripe.confirmPayment
      .mockResolvedValueOnce({
        error: { code: "card_declined", message: "Your card was declined." },
        paymentIntent: { status: "requires_payment_method" },
      })
      .mockResolvedValueOnce({
        paymentIntent: {
          id: "pi_deferred",
          client_secret: "pi_deferred_secret",
          status: "succeeded",
        },
      });
    await act(async () => root.render(
      <DeferredTierCheckout
        amount={4900}
        currency="EUR"
        returnUrl="http://localhost/checkout/success"
        createIntent={createIntent}
      />,
    ));

    await submit();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "Your card was declined.",
    );
    await submit();

    expect(mocks.stripe.confirmPayment).toHaveBeenCalledTimes(2);
    expect(createIntent).toHaveBeenCalledTimes(1);
  });
});
