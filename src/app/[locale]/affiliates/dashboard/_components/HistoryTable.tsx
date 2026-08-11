import type { ReactElement } from "react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { CommissionEntry, CommissionStatus } from "@/lib/affiliates";

// Statuses stay neutral text: green is reserved for money amounts only.
const STATUS_META: Record<CommissionStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "text-foreground" },
  pending: { label: "Pending", className: "text-muted-foreground" },
  refunded: { label: "Refunded", className: "text-destructive" },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function HistoryTable({ history }: { history: CommissionEntry[] }): ReactElement {
  return (
    <section
      aria-labelledby="commission-history-title"
      className="overflow-hidden rounded-xl border border-border"
    >
      <div className="flex flex-col gap-2 px-5 pt-5">
        <h2
          id="commission-history-title"
          className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
        >
          Commission history
        </h2>
        <p className="text-xs text-muted-foreground">
          One row per payment a referred member makes. Identities are masked
          for privacy.
        </p>
      </div>

      {history.length === 0 ? (
        <p className="px-5 pb-5 pt-4 text-sm text-muted-foreground">
          No commissions yet. They appear here the moment a referred member
          makes a payment.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">
              Commission history: member, commission amount, status, and date
            </caption>
            <thead>
              <tr className="border-y border-border">
                <th
                  scope="col"
                  className="px-5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Member
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Commission
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-5 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => {
                const status = STATUS_META[entry.status] ?? STATUS_META.pending;
                return (
                  <tr key={entry.id} className="border-b border-dashed border-border last:border-b-0">
                    <td className="px-5 py-3 text-xs text-foreground">
                      {entry.referredMasked}
                    </td>
                    <td
                      className={`px-4 py-3 text-right text-xs font-semibold tabular-nums ${entry.status === "refunded" ? "text-muted-foreground line-through" : "text-success"}`}
                    >
                      {formatMinorUnits(entry.amountMinor, entry.currency)}
                    </td>
                    <td className={`px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${status.className}`}>
                      {status.label}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {formatDate(entry.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

