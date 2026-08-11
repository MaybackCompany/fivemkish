"use client";

import { useState } from "react";
import { Icon } from "@/components/blog-blocks/Icon";
import type { ShareBlock as ShareBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — social share row (client). Resolves the URL + title from the
// live document at click time (the renderer doesn't thread article context into
// this block), so it shares whatever page it sits on. Reuses .share-row +
// .bos-btn from blog-os.css. Copy uses the async Clipboard API with a graceful
// fallback; the native share sheet is offered first on supporting devices.

function shareTargets(url: string, title: string): { x: string; linkedin: string } {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  return {
    x: `https://x.com/intent/tweet?url=${u}&text=${t}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
  };
}

export default function ShareBlock({ block }: { block: ShareBlockT }): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const label = block.label?.trim() || "Share this article";

  const currentUrl = (): string => (typeof window !== "undefined" ? window.location.href : "");
  const currentTitle = (): string => (typeof document !== "undefined" ? document.title : "");

  const open = (kind: "x" | "linkedin") => {
    const { x, linkedin } = shareTargets(currentUrl(), currentTitle());
    window.open(kind === "x" ? x : linkedin, "_blank", "noopener,noreferrer");
  };

  const copy = async () => {
    const url = currentUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: currentTitle(), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // User dismissed the share sheet or clipboard was blocked — no-op.
    }
  };

  return (
    <div className="share-row">
      <span className="lbl">{label}</span>
      <button type="button" className="bos-btn sm" aria-label="Share on X" onClick={() => open("x")}>
        <Icon name="share" size={15} />X
      </button>
      <button
        type="button"
        className="bos-btn sm"
        aria-label="Share on LinkedIn"
        onClick={() => open("linkedin")}
      >
        <Icon name="share" size={15} />
        LinkedIn
      </button>
      <button
        type="button"
        className="bos-btn sm"
        aria-label={copied ? "Link copied" : "Copy link"}
        data-copied={copied || undefined}
        onClick={copy}
      >
        <Icon name={copied ? "check" : "copy"} size={15} />
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

