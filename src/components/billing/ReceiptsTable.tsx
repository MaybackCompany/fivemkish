"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Mail, Receipt } from "lucide-react";
import { ErrorMessage } from "@/components/ui/ErrorMessage";
import { LoadingState } from "@/components/ui/LoadingState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/Toast";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { InvoiceRow } from "./billing-hub-types";
import { formatBillingDate, readApiError } from "./billing-hub-types";

interface StatusMeta {
  label: string;
  className: string;
}

// Semantic tint chips mirror the prototype's chip language:
// paid -> success, open/pending -> warning, void/failed -> destructive.
function statusMeta(status: string): StatusMeta {
  switch (status) {
    case "paid":
      return { label: "Paid", className: "bg-[var(--success-tint)] text-success" };
    case "open":
    case "pending":
      return { label: status === "open" ? "Open" : "Pending", className: "bg-[var(--warning-tint)] text-warning" };
    case "void":
      return { label: "Void", className: "bg-[var(--destructive-tint)] text-destructive" };
    default:
      return { label: "Failed", className: "bg-[var(--destructive-tint)] text-destructive" };
  }
}

/**
 * History tab: dense accessible receipts table backed by Stripe invoices.
 * Actions rest at 60% opacity and go fully opaque on row hover AND
 * :focus-within; they are never invisible at rest.
 */
export function ReceiptsTable() {
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const fetchInvoices = useCallback(async (cursor?: string) => {
    setError(null);
    try {
      const url = cursor
        ? `/api/billing/invoices?cursor=${encodeURIComponent(cursor)}`
        : "/api/billing/invoices";
      const res = await fetch(url);
      const data: unknown = await res.json();
      if (!res.ok) {
        throw new Error(readApiError(data, "Failed to load receipts."));
      }
      const page = data as {
        invoices: InvoiceRow[];
        hasMore: boolean;
        nextCursor: string | null;
      };
      setInvoices((prev) => (cursor ? [...prev, ...page.invoices] : page.invoices));
      setNextCursor(page.hasMore ? page.nextCursor : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load receipts.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleResend = useCallback(
    async (invoice: InvoiceRow) => {
      setResendingId(invoice.id);
      try {
        const res = await fetch(`/api/billing/invoices/${invoice.id}/resend`, {
          method: "POST",
        });
        const data: unknown = await res.json();
        if (!res.ok) {
          throw new Error(readApiError(data, "Could not resend the receipt."));
        }
        toast("Receipt sent to your email.");
      } catch (err) {
        toast(
          err instanceof Error ? err.message : "Could not resend the receipt.",
          "error",
        );
      } finally {
        setResendingId(null);
      }
    },
    [toast],
  );

  if (loading) {
    return <LoadingState label="Loading receipts..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchInvoices();
        }}
      />
    );
  }

  if (invoices.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center">
        <Receipt className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
        <h3 className="mt-3 font-display text-base font-semibold text-foreground">
          No receipts yet
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Your first invoice shows up here after your next charge.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4">Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="px-4 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice) => {
              const meta = statusMeta(invoice.status);
              const dateLabel = formatBillingDate(invoice.date);
              return (
                <TableRow key={invoice.id} className="group/receipt">
                  <TableCell className="px-4 whitespace-nowrap text-foreground">
                    {dateLabel}
                  </TableCell>
                  <TableCell className="max-w-[280px] truncate text-muted-foreground">
                    {invoice.description}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium text-foreground">
                    {formatMinorUnits(invoice.amountMinor, invoice.currency)}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                  </TableCell>
                  <TableCell className="px-4">
                    <div className="flex items-center justify-end gap-1 opacity-60 transition-opacity duration-150 group-hover/receipt:opacity-100 group-focus-within/receipt:opacity-100 motion-reduce:transition-none">
                      {(invoice.invoicePdf ?? invoice.hostedInvoiceUrl) && (
                        <a
                          href={invoice.invoicePdf ?? invoice.hostedInvoiceUrl ?? "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Download receipt for ${dateLabel}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <Download className="h-4 w-4" aria-hidden />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleResend(invoice)}
                        disabled={resendingId !== null}
                        aria-label={`Resend receipt for ${dateLabel}`}
                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                      >
                        <Mail
                          className={`h-4 w-4 ${resendingId === invoice.id ? "motion-safe:animate-pulse" : ""}`}
                          aria-hidden
                        />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {nextCursor && (
        <button
          type="button"
          onClick={() => {
            setLoadingMore(true);
            fetchInvoices(nextCursor);
          }}
          disabled={loadingMore}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {loadingMore ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
}

