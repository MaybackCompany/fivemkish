"use client";

import { useState, type ReactElement } from "react";
import { useToast } from "@/components/ui/Toast";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import {
  PAYOUT_THRESHOLD_MINOR,
  formatEarnings,
  payoutEligibleBucket,
  type CurrencyTotal,
  type PayoutRequestView,
} from "@/lib/affiliates";

interface PayoutCardProps {
  payoutEmail: string | null;
  earnings: CurrencyTotal[];
  payoutRequests: PayoutRequestView[];
  onPayoutEmailSaved: (email: string) => void;
  onRequested?: () => void;
}

// Statuses stay neutral: green is reserved for money amounts, amber for
// urgency. Only a rejected request reads as destructive.
const STATUS_TEXT: Record<string, string> = {
  requested: "text-muted-foreground",
  approved: "text-foreground",
  paid: "text-foreground",
  rejected: "text-destructive",
};

function reqDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function PayoutCard({
  payoutEmail,
  earnings,
  payoutRequests,
  onPayoutEmailSaved,
  onRequested,
}: PayoutCardProps): ReactElement {
  const { toast } = useToast();
  const [emailInput, setEmailInput] = useState(payoutEmail ?? "");
  const [saving, setSaving] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Threshold clears in ANY earning currency (prices are EUR-locked; the old
  // USD-only gate dead-ended EUR affiliates — confirmed P1, 2026-07-10).
  const bucket = payoutEligibleBucket(earnings);
  const hasOpenRequest = payoutRequests.some((r) => r.status === "requested" || r.status === "approved");
  const eligible = bucket !== null && Boolean(payoutEmail) && !hasOpenRequest;
  const thresholdLabel = formatMinorUnits(PAYOUT_THRESHOLD_MINOR, bucket?.currency ?? "EUR");
  const pendingLabel = formatEarnings(earnings, "pendingMinor");

  async function handleSaveEmail(): Promise<void> {
    if (saving || emailInput.trim().length === 0) return;
    setSaving(true);
    setInlineError(null);
    try {
      const res = await fetch("/api/affiliates/payout-email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payoutEmail: emailInput.trim() }),
      });
      if (res.status === 401) {
        setInlineError("Your session expired. Sign in again to save.");
        return;
      }
      const body = (await res.json()) as { payoutEmail?: string; error?: string };
      if (!res.ok || !body.payoutEmail) {
        setInlineError(body.error ?? "Could not save. Try again.");
        return;
      }
      onPayoutEmailSaved(body.payoutEmail);
      toast("Payout email saved");
    } catch {
      setInlineError("Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRequestPayout(): Promise<void> {
    if (!eligible || requesting) return;
    setRequesting(true);
    try {
      const res = await fetch("/api/affiliates/payout-request", { method: "POST" });
      if (res.status === 401) {
        toast("Your session expired. Sign in again to request a payout.", "error");
        return;
      }
      const body = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !body.ok) {
        toast(body.error ?? "Could not send the request. Try again.", "error");
        return;
      }
      toast("Payout requested. We process payouts monthly.");
      onRequested?.();
    } catch {
      toast("Could not send the request. Try again.", "error");
    } finally {
      setRequesting(false);
    }
  }

  return (
    <section
      aria-labelledby="payouts-title"
      className="flex flex-col rounded-xl border border-border p-6"
    >
      <h2
        id="payouts-title"
        className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
      >
        Payouts
      </h2>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        Paid monthly by PayPal or bank transfer to your payout email. Refunds are clawed back from pending.
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label htmlFor="payout-email" className="mb-1 block text-xs text-muted-foreground">Payout email</label>
          <input
            id="payout-email"
            type="email"
            autoComplete="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="you@example.com"
            aria-describedby={inlineError ? "payout-email-error" : undefined}
            aria-invalid={inlineError ? true : undefined}
            className="w-full rounded-[var(--r-ctl)] border border-border bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => void handleSaveEmail()}
            aria-disabled={saving || emailInput.trim().length === 0}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--r-ctl)] border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {saving ? "Saving" : "Save"}
          </button>
        </div>
      </div>
      {inlineError ? (
        <p id="payout-email-error" className="mt-2 text-xs text-destructive">{inlineError}</p>
      ) : null}

      <div className="mt-4 border-t border-border pt-4">
        <p id="payout-threshold-help" className="text-[13px] leading-relaxed text-muted-foreground tabular-nums">
          {hasOpenRequest
            ? `Payout requested. ${pendingLabel} pending. We process payouts monthly.`
            : bucket
              ? `You have ${pendingLabel} pending. Request a payout any time; we send payouts monthly.`
              : `You need ${thresholdLabel} to request a payout. You have ${pendingLabel} so far.`}
          {!payoutEmail ? " Add a payout email to get paid." : ""}
        </p>
        <button
          type="button"
          onClick={() => void handleRequestPayout()}
          aria-disabled={!eligible || requesting}
          aria-describedby="payout-threshold-help"
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[var(--r-ctl)] border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
        >
          {requesting ? "Sending request" : hasOpenRequest ? "Requested" : "Request payout"}
        </button>
      </div>

      {payoutRequests.length > 0 ? (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Payout requests
          </p>
          <ul className="flex flex-col">
            {payoutRequests.slice(0, 4).map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 border-b border-dashed border-border py-1.5 text-[13px] last:border-0"
              >
                <span className="font-semibold tabular-nums text-success">
                  {formatMinorUnits(r.amountMinor, r.currency)}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{reqDate(r.createdAt)}</span>
                <span
                  className={`font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${STATUS_TEXT[r.status] ?? STATUS_TEXT.requested}`}
                >
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

