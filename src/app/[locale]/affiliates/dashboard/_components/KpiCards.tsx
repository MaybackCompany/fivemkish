import type { ReactElement } from "react";
import {
  formatEarnings,
  type CurrencyTotal,
  type ReferralStats,
} from "@/lib/affiliates";

interface KpiCardsProps {
  stats: ReferralStats;
  earnings: CurrencyTotal[];
}

interface KpiTileProps {
  label: string;
  value: string;
  helper: string | null;
  /** Green is reserved for money amounts only. */
  money?: boolean;
}

function KpiTile({ label, value, helper, money = false }: KpiTileProps): ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-5">
      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <p
        className={`font-display text-[30px] font-extrabold leading-none tracking-[-0.02em] tabular-nums ${money ? "text-success" : "text-foreground"}`}
      >
        {value}
      </p>
      {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
    </div>
  );
}

export function KpiCards({ stats, earnings }: KpiCardsProps): ReactElement {
  const hasReferrals = stats.totalReferred > 0;
  const conversionRate =
    stats.totalReferred > 0
      ? Math.round((stats.converted / stats.totalReferred) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiTile
        label="Pending"
        value={formatEarnings(earnings, "pendingMinor")}
        helper={hasReferrals ? "Accrues on every payment" : "No referrals yet"}
        money
      />
      <KpiTile
        label="Paid out"
        value={formatEarnings(earnings, "paidMinor")}
        helper="Sent monthly"
        money
      />
      <KpiTile
        label="Referrals"
        value={String(stats.totalReferred)}
        helper={hasReferrals ? "Signed up with your link" : "No referrals yet"}
      />
      <KpiTile
        label="Conversions"
        value={String(stats.converted)}
        helper={
          hasReferrals ? `${conversionRate}% became paying members` : "No referrals yet"
        }
      />
    </div>
  );
}

