"use client";

import { useState, type ReactElement } from "react";
import { Check, Copy } from "lucide-react";
import { copyToClipboard } from "@/lib/clipboard";
import { useToast } from "@/components/ui/Toast";
import { buildShareTemplates } from "@/lib/affiliates";

interface ReferralLinkCardProps {
  referralLink: string;
}

export function ReferralLinkCard({
  referralLink,
}: ReferralLinkCardProps): ReactElement {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState<string | null>(null);

  function handleCopyLink(): void {
    void copyToClipboard(referralLink).then((ok) => {
      if (!ok) {
        toast("Could not copy. Select the link and copy it manually.", "error");
        return;
      }
      setCopied(true);
      toast("Link copied");
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleCopyTemplate(label: string, text: string): void {
    void copyToClipboard(text).then((ok) => {
      if (!ok) return;
      setCopiedTemplate(label);
      toast(`${label} message copied`);
      setTimeout(() => setCopiedTemplate(null), 2000);
    });
  }

  const templates = buildShareTemplates(referralLink);

  return (
    <section
      aria-labelledby="referral-link-title"
      className="rounded-xl border border-accent/40 bg-card p-6 shadow-[0_0_0_1px_var(--accent-line,rgba(0,145,255,0.2)),0_12px_40px_-18px_rgba(0,145,255,0.35)]"
    >
      <h2
        id="referral-link-title"
        className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
      >
        Your referral link
      </h2>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        Share this link. You earn 20% of every payment from members who sign up
        through it, for as long as they stay.
      </p>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="affiliate-link" className="sr-only">
          Referral link
        </label>
        <input
          id="affiliate-link"
          readOnly
          value={referralLink}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 truncate rounded-[var(--r-ctl)] border border-border bg-transparent px-3 py-2.5 font-mono text-[13px] text-foreground"
        />
        <button
          type="button"
          onClick={handleCopyLink}
          aria-label="Copy referral link"
          className="co-cta inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--r-ctl)] px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>

      <div className="mt-5 border-t border-border pt-4">
        <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Share kit
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {templates.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => handleCopyTemplate(t.label, t.text)}
              className="flex min-h-11 items-center justify-between rounded-[var(--r-ctl)] border border-border bg-transparent px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
            >
              <span className="font-medium">Copy {t.label} message</span>
              {copiedTemplate === t.label ? (
                <Check className="h-3.5 w-3.5 text-foreground" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

