"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Users2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { copyToClipboard } from "@/lib/clipboard";
import { formatTotalEarned, type ReferralData } from "@/lib/affiliates";
import { LoadingState } from "@/components/ui/LoadingState";

export function ReferralsSection() {
  const [data, setData] = useState<ReferralData | null>(null);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/referrals")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: ReferralData) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function copy() {
    if (!data) return;
    copyToClipboard(data.referralLink).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  return (
    <section id="referrals" className="scroll-mt-24">
      <header className="mb-4">
        <h2 className="text-xl font-semibold font-display">Referrals</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Share your link. Earn 20% of every payment from members you refer,
          for as long as they stay.
        </p>
      </header>

      {error && (
        <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 text-sm text-muted-foreground">
          Couldn&rsquo;t load referral data.
        </div>
      )}

      {!error && data === null && (
        <LoadingState label="Loading referrals..." />
      )}

      {!error && data && (
        <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2">
            <Users2 className="h-4 w-4 text-accent" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Your link
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <code className="flex-1 truncate rounded-[var(--r-ctl)] border border-border bg-secondary/40 px-3 py-2 text-xs text-foreground">
              {data.referralLink}
            </code>
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-[var(--r-ctl)] border border-border px-3 py-2 text-xs font-medium text-foreground hover:bg-secondary/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-3">
            <div className="rounded-[var(--r-ctl)] border border-accent/20 bg-[var(--accent-tint)] p-3">
              <dt className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Referred
              </dt>
              <dd className="mt-1 font-display text-lg font-semibold tabular-nums text-foreground">
                {data.stats.totalReferred}
              </dd>
            </div>
            <div className="rounded-[var(--r-ctl)] border border-success/20 bg-[var(--success-tint)] p-3">
              <dt className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Converted
              </dt>
              <dd className="mt-1 font-display text-lg font-semibold tabular-nums text-foreground">
                {data.stats.converted}
              </dd>
            </div>
            <div className="rounded-[var(--r-ctl)] border border-warning/20 bg-[var(--warning-tint)] p-3">
              <dt className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Earned
              </dt>
              <dd className="mt-1 font-display text-lg font-semibold tabular-nums text-foreground">
                {formatTotalEarned(data.earnings)}
              </dd>
            </div>
          </dl>

          <Link
            href="/affiliates/dashboard"
            className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Open the affiliate dashboard
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}
    </section>
  );
}

