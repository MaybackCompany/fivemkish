"use client";

import { useState, type ReactElement } from "react";
import { ArrowRight, Check, ChevronDown, Copy, Gift } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { copyToClipboard } from "@/lib/clipboard";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  buildShareTemplates,
  formatTotalEarned,
  type ReferralData,
} from "@/lib/affiliates";

interface ReferralWidgetProps {
  data: ReferralData | null;
}

export function ReferralWidget({ data }: ReferralWidgetProps): ReactElement | null {
  const [copied, setCopied] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState<string | null>(null);
  // Share kit is the heaviest block on the page; keep it folded by default so
  // the account strip stays calm. The link + stats remain visible.
  const [kitOpen, setKitOpen] = useState(false);

  if (!data) return null;

  function handleCopyLink(): void {
    if (!data) return;
    void copyToClipboard(data.referralLink).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleCopyTemplate(label: string, text: string): void {
    void copyToClipboard(text).then((ok) => {
      if (!ok) return;
      setCopiedTemplate(label);
      setTimeout(() => setCopiedTemplate(null), 2000);
    });
  }

  const templates = buildShareTemplates(data.referralLink);
  const earnedLabel = formatTotalEarned(data.earnings);

  return (
    <div className="flex flex-col gap-4 rounded-[var(--r-card)] border border-border bg-card p-5">
      <div className="flex items-center gap-2">
        <Gift className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-foreground">Refer &amp; earn</h3>
      </div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        Earn 20% of every payment from members who join with your link, for as
        long as they stay.
      </p>

      <div className="flex items-center gap-2">
        <input
          readOnly
          value={data.referralLink}
          aria-label="Referral link"
          className="flex-1 min-w-0 truncate rounded-[var(--r-ctl)] border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
        />
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  onClick={handleCopyLink}
                  aria-label="Copy referral link"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-ctl)] border border-border bg-background text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              }
            />
            <TooltipContent>{copied ? "Copied!" : "Copy referral link"}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1 rounded-[var(--r-ctl)] border border-border bg-background px-2 py-2">
          <div className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">Joined</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">{data.stats.totalReferred}</div>
        </div>
        <div className="flex flex-col gap-1 rounded-[var(--r-ctl)] border border-border bg-background px-2 py-2">
          <div className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">Converted</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">{data.stats.converted}</div>
        </div>
        <div className="flex flex-col gap-1 rounded-[var(--r-ctl)] border border-border bg-background px-2 py-2">
          <div className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">Earned</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">{earnedLabel}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setKitOpen((open) => !open)}
          aria-expanded={kitOpen}
          aria-controls="referral-share-kit"
          className="flex w-full items-center justify-between rounded-[var(--r-ctl)] text-left text-[11px] font-mono uppercase tracking-wide text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Share kit
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${kitOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        {kitOpen && (
          <div id="referral-share-kit" className="flex flex-col gap-1.5">
            {templates.map((t) => (
              <button
                key={t.label}
                onClick={() => handleCopyTemplate(t.label, t.text)}
                className="flex items-center justify-between rounded-[var(--r-ctl)] border border-border bg-background px-3 py-2 text-left text-xs text-foreground transition-colors duration-150 hover:bg-secondary cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="font-medium">Copy {t.label} message</span>
                {copiedTemplate === t.label ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <Link
        href="/affiliates/dashboard"
        className="inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        View affiliate dashboard
        <ArrowRight className="h-3 w-3" />
      </Link>
    </div>
  );
}

