"use client";

// Blog OS — sticky bottom CTA bar (Conversion). Client component. Reuses
// .sticky-cta + .hook + .bos-btn.primary from blog-os.css. Mirrors the
// page-level StickyCta: a fixed bar that slides up (transform only) once the
// reader is mid-article and hides again near the end. The slide respects
// prefers-reduced-motion via the CSS transition on .sticky-cta.
import { useEffect, useState } from "react";
import Link from "next/link";
import type { StickyCtaBlock as StickyCtaBlockT } from "@/lib/blog-blocks/types";

export default function StickyCtaBlock({
  block,
  linkAllowed = true,
}: {
  block: StickyCtaBlockT;
  linkAllowed?: boolean;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const fn = () => {
      const de = document.documentElement;
      const max = de.scrollHeight - window.innerHeight;
      setShow(window.scrollY > 900 && window.scrollY < max - 700);
    };
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <div className={"sticky-cta" + (show ? " show" : "")}>
      <span className="hook">
        <b>{block.hook}</b>
      </span>
      {linkAllowed ? (
        <Link href={block.href} className="bos-btn primary">
          {block.label}
        </Link>
      ) : (
        <span>{block.label}</span>
      )}
    </div>
  );
}
