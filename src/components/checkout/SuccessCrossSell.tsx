"use client";

import { ArrowRight, Gauge } from "@/components/icons";
import { localizedPath } from "@/lib/member-navigation";
import { trackEvent } from "@/lib/analytics";

export interface SuccessCrossSellProps {
  locale: string;
}

export function SuccessCrossSell({ locale }: SuccessCrossSellProps) {
  return (
    <div className="mt-4 rounded-[var(--r-lg)] border border-border bg-card p-5 text-left">
      <div className="flex items-start gap-3">
        <span className="co-tile mt-0.5" aria-hidden="true">
          <Gauge strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[14px] font-bold text-foreground">
            Need a technical review?
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
            Review the current FiveM Server X-Ray scope, availability, and delivery terms.
          </p>
          <a
            href={localizedPath(locale, "/server-xray")}
            onClick={() =>
              trackEvent("success_crosssell_click", {
                mechanic: "success_crosssell",
                destination: "server_xray",
              })
            }
            className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
          >
            Review the Server X-Ray
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
