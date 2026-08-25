"use client";

// Blog OS — exit-intent offer (Conversion). Client component. Shows a centered
// modal once per session when the cursor leaves the top of the viewport
// (classic exit intent). sessionStorage guards it to a single appearance.
// Dismiss on close button, backdrop click, or Escape. New CSS: .blk-exit (see
// manifest.newCssClasses).
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/blog-blocks/Icon";
import type { ExitIntentBlock as ExitIntentBlockT } from "@/lib/blog-blocks/types";

const SEEN_KEY = "bos-exit-intent-seen";

export default function ExitIntentBlock({
  block,
  linkAllowed = true,
}: {
  block: ExitIntentBlockT;
  linkAllowed?: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.sessionStorage.getItem(SEEN_KEY) === "1") return;
    } catch {
      // sessionStorage unavailable (privacy mode): fall through, no guard.
    }
    const onLeave = (e: MouseEvent) => {
      if (e.clientY > 0 || e.relatedTarget) return;
      setOpen(true);
      try {
        window.sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        // ignore persistence failure
      }
      document.removeEventListener("mouseout", onLeave);
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="blk-exit" role="presentation" onClick={() => setOpen(false)}>
      <div
        className="exit-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bos-exit-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="exit-close"
          aria-label="Close"
          onClick={() => setOpen(false)}
        >
          <Icon name="x" size={16} />
        </button>
        <h3 id="bos-exit-title" className="exit-title">
          {block.title}
        </h3>
        {block.offer ? <p className="exit-offer">{block.offer}</p> : null}
        {linkAllowed ? (
          <Link href={block.href} className="btn-shimmer" onClick={() => setOpen(false)}>
            {block.label}
          </Link>
        ) : (
          <span>{block.label}</span>
        )}
      </div>
    </div>
  );
}
