"use client";

// Sticky purchase bar on blog articles: slides up once the reader is past
// the hero, dismissible for the rest of the visit. Per-article target
// (plans checkout by default, custom link, or off) set in the Blog OS editor.

import { useEffect, useState } from "react";
import Link from "next/link";

const SHOW_AFTER_PX = 520;

interface ArticleStickyBarProps {
  label: string;
  href: string;
  text: string;
}

export default function ArticleStickyBar({ label, href, text }: ArticleStickyBarProps) {
  const [shown, setShown] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setShown(window.scrollY > SHOW_AFTER_PX);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <div className="art-stickybar" data-shown={shown} aria-hidden={!shown}>
      <span className="sb-text">{text}</span>
      <Link className="sb-btn" href={href} tabIndex={shown ? 0 : -1}>
        {label}
      </Link>
      <button
        type="button"
        className="sb-close"
        aria-label="Hide this bar"
        tabIndex={shown ? 0 : -1}
        onClick={() => setDismissed(true)}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M2 2l8 8M10 2l-8 8" />
        </svg>
      </button>
    </div>
  );
}

