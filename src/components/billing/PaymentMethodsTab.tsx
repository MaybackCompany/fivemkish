"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { LoadingState } from "@/components/ui/LoadingState";
import { useToast } from "@/components/ui/Toast";
import { AddCardDialog } from "@/components/billing/AddCardDialog";
import type { PaymentMethodRow } from "./billing-hub-types";
import { readApiError } from "./billing-hub-types";

const BRAND_LABELS: Record<string, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  discover: "Discover",
  diners: "Diners Club",
  jcb: "JCB",
  unionpay: "UnionPay",
  cartes_bancaires: "Cartes Bancaires",
};

function brandLabel(method: PaymentMethodRow): string {
  return BRAND_LABELS[method.brand] ?? method.brand;
}

function methodLabel(method: PaymentMethodRow): string {
  if (method.type === "card") {
    return `${brandLabel(method)} ending in ${method.last4}`;
  }
  return brandLabel(method);
}

/**
 * Payment methods tab: list saved methods, add via SetupIntent dialog,
 * set default, remove (server blocks detaching the default/only method
 * while a subscription is active).
 */
export function PaymentMethodsTab() {
  const { toast } = useToast();
  const [methods, setMethods] = useState<PaymentMethodRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<PaymentMethodRow | null>(null);

  const fetchMethods = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/billing/payment-methods");
      const data: unknown = await res.json();
      if (!res.ok) {
        throw new Error(readApiError(data, "Failed to load payment methods."));
      }
      const rows =
        typeof data === "object" && data !== null && "methods" in data
          ? ((data as { methods: PaymentMethodRow[] }).methods)
          : [];
      setMethods(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load payment methods.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMethods();
  }, [fetchMethods]);

  const handleSetDefault = useCallback(
    async (method: PaymentMethodRow) => {
      setBusyId(method.id);
      setActionError(null);
      try {
        const res = await fetch(
          `/api/billing/payment-methods/${method.id}/default`,
          { method: "POST" },
        );
        const data: unknown = await res.json();
        if (!res.ok) {
          throw new Error(readApiError(data, "Could not update your default card."));
        }
        toast(`${methodLabel(method)} is now your default.`);
        await fetchMethods();
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Could not update your default card.",
        );
      } finally {
        setBusyId(null);
      }
    },
    [fetchMethods, toast],
  );

  const handleRemove = useCallback(async () => {
    if (!removeTarget) return;
    const target = removeTarget;
    setRemoveTarget(null);
    setBusyId(target.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/billing/payment-methods/${target.id}`, {
        method: "DELETE",
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        throw new Error(readApiError(data, "Could not remove this card."));
      }
      toast(`${methodLabel(target)} removed.`);
      await fetchMethods();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not remove this card.",
      );
    } finally {
      setBusyId(null);
    }
  }, [removeTarget, fetchMethods, toast]);

  if (loading) {
    return <LoadingState label="Loading payment methods..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchMethods();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {methods.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <CreditCard
            className="mx-auto h-8 w-8 text-muted-foreground"
            aria-hidden
          />
          <h3 className="mt-3 font-display text-base font-semibold text-foreground">
            No saved cards
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a card so renewals never miss a beat.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {methods.map((method) => (
            <li
              key={method.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4"
            >
              <CreditCard className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {brandLabel(method)}
                  {method.last4 && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      **** {method.last4}
                    </span>
                  )}
                </p>
                {method.expMonth && method.expYear && (
                  <p className="text-xs text-muted-foreground">
                    Expires {String(method.expMonth).padStart(2, "0")}/
                    {method.expYear}
                  </p>
                )}
              </div>
              {method.isDefault ? (
                <Badge className="bg-accent text-accent-foreground">Default</Badge>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSetDefault(method)}
                  disabled={busyId !== null}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                >
                  {busyId === method.id ? "Saving..." : "Make default"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRemoveTarget(method)}
                disabled={busyId !== null}
                aria-label={`Remove ${methodLabel(method)}`}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {actionError && (
        <p className="text-sm text-destructive" role="alert">
          {actionError}
        </p>
      )}

      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Plus className="h-4 w-4" aria-hidden />
        Add card
      </button>

      <AddCardDialog
        open={addOpen}
        returnUrl={
          typeof window !== "undefined"
            ? `${window.location.origin}${window.location.pathname}#payment-methods`
            : "/billing#payment-methods"
        }
        onClose={() => setAddOpen(false)}
        onAdded={() => {
          setAddOpen(false);
          toast("Card saved.");
          setLoading(true);
          fetchMethods();
        }}
      />

      <ConfirmDialog
        open={removeTarget !== null}
        title="Remove this card?"
        message={
          removeTarget
            ? `${methodLabel(removeTarget)} will be removed from your account.`
            : ""
        }
        confirmLabel="Remove card"
        cancelLabel="Keep card"
        variant="danger"
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}

