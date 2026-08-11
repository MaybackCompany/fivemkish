"use client";

import { useCallback, useEffect, useState, type ReactElement } from "react";
import { Share2, UserPlus, Repeat } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import type { ReferralData } from "@/lib/affiliates";
import { KpiCards } from "./_components/KpiCards";
import { ReferralLinkCard } from "./_components/ReferralLinkCard";
import { PayoutCard } from "./_components/PayoutCard";
import { HistoryTable } from "./_components/HistoryTable";
import { LoadingState } from "@/components/ui/LoadingState";

type LoadState = "loading" | "error" | "ready";

const STEPS = [
  { n: "01", icon: Share2, title: "Share your link", desc: "Post it in your Discord, content, or DMs." },
  { n: "02", icon: UserPlus, title: "Member signs up", desc: "Anyone who joins through your link is yours." },
  { n: "03", icon: Repeat, title: "Earn 20% recurring", desc: "On every payment they make, for as long as they stay." },
] as const;

/** Three-step earning explainer, shown only before the first referral. */
function HowToStartStrip(): ReactElement {
  return (
    <ol className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {STEPS.map((s) => (
        <li key={s.title} className="flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {s.n}
            </span>
            <s.icon className="h-4 w-4 text-foreground" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-[14px] font-semibold text-foreground">{s.title}</p>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{s.desc}</p>
        </li>
      ))}
    </ol>
  );
}

export function AffiliateDashboardClient(): ReactElement {
  const [data, setData] = useState<ReferralData | null>(null);
  const [state, setState] = useState<LoadState>("loading");

  const load = useCallback(async (): Promise<void> => {
    setState("loading");
    try {
      const res = await fetch("/api/referrals");
      if (res.status === 401) {
        // Session expired mid-visit: a retry can never succeed, send them to
        // sign back in and return straight here afterwards.
        window.location.assign(
          `/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname)}`,
        );
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = (await res.json()) as ReferralData;
      setData(body);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const fresh = !!data && data.stats.totalReferred === 0;

  return (
    <div className="relative min-h-screen bg-background">
      {/* Landing/checkout backdrop: black canvas + radial glow grid, matching
          /build and /services so the affiliate flow stays one design world. */}
      <div className="co-bg-grid" aria-hidden />
      <Navbar />
      <main id="main-content" className="relative mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        <header className="mb-8">
          <span className="co-eyebrow">Affiliate program</span>
          <h1 className="mt-2 font-display text-[clamp(28px,4vw,40px)] font-extrabold leading-[1.05] tracking-[-0.03em] text-foreground">
            Earn 20% recurring,{" "}
            <span className="text-accent">for as long as they stay.</span>
          </h1>
          <p className="mt-3 max-w-[58ch] text-pretty text-[15px] leading-relaxed text-muted-foreground">
            You earn 20% of every payment from members you refer. Forever, not just the first month.
            {data ? (
              <>
                {" "}Your code:{" "}
                <span className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[13px] font-semibold text-foreground">
                  {data.referralCode}
                </span>
              </>
            ) : null}
          </p>
        </header>

        {state === "loading" ? <LoadingState label="Loading dashboard..." /> : null}

        {state === "error" ? (
          <div className="rounded-xl border border-border p-6">
            <p className="text-sm text-foreground">Could not load your affiliate data.</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[var(--r-ctl)] border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : null}

        {state === "ready" && data ? (
          <div className="space-y-6">
            {fresh ? <HowToStartStrip /> : null}

            <KpiCards stats={data.stats} earnings={data.earnings} />

            {/* Focal: copying the referral link is the ONE primary action */}
            <ReferralLinkCard referralLink={data.referralLink} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <PayoutCard
                payoutEmail={data.payoutEmail}
                earnings={data.earnings}
                payoutRequests={data.payoutRequests}
                onPayoutEmailSaved={(email) =>
                  setData((prev) => (prev ? { ...prev, payoutEmail: email } : prev))
                }
                onRequested={() => void load()}
              />
              <HistoryTable history={data.history} />
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

