import { Check, CreditCard, Shield } from "@/components/icons";

export interface CheckoutTrustSignalsProps {
  purchaseTerms: string;
  className?: string;
  /** "Cancel anytime" only applies to recurring plan purchases. */
  isSubscription?: boolean;
}

export function CheckoutTrustSignals({
  purchaseTerms,
  className = "",
  isSubscription = false,
}: CheckoutTrustSignalsProps) {
  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
        <span>{purchaseTerms}</span>
      </div>
      {isSubscription && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
          Cancel anytime
        </div>
      )}
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <CreditCard className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
        Secure checkout via Stripe
      </div>
    </div>
  );
}
