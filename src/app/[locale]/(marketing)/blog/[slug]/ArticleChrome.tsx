"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { trackEvent } from "@/lib/analytics";
import {
  ZEROTRUST_PARTNER_CLICK_EVENT,
  zeroTrustPartnerClickProperties,
  type PartnerLinkPlacement,
} from "@/lib/partner-analytics";

// Client chrome for the article page (design: Blog OS): top read-progress bar
// (scaleX transform, compositor-safe), TOC scroll-spy rail with a share
// mini-section, share row (copy link + X), copy buttons on code blocks, and
// a sticky bottom CTA that appears mid-read. Window-scroll based (the
// marketing pages scroll the viewport).

export interface TocItem {
  id: string;
  text: string;
  level?: 2 | 3;
}

export function ZeroTrustOutboundTracker({
  articleSlug,
  locale,
}: {
  articleSlug: string;
  locale: string;
}) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;

      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      let destination: URL;
      try {
        destination = new URL(anchor.href);
      } catch {
        return;
      }

      const placement: PartnerLinkPlacement = anchor.closest(".article-body")
        ? "article_body"
        : anchor.closest(".blk-cta")
          ? "related_cta"
          : "article_chrome";

      const properties = zeroTrustPartnerClickProperties({
        articleSlug,
        locale,
        placement,
        destination,
        linkText: anchor.textContent?.trim().slice(0, 120) || undefined,
      });
      if (!properties) return;

      trackEvent(ZEROTRUST_PARTNER_CLICK_EVENT, properties);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [articleSlug, locale]);

  return null;
}

export function ReadProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fn = () => {
      const de = document.documentElement;
      const max = de.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    window.addEventListener("resize", fn);
    return () => {
      window.removeEventListener("scroll", fn);
      window.removeEventListener("resize", fn);
    };
  }, []);
  return (
    <div className="read-progress" aria-hidden>
      <div ref={bar} />
    </div>
  );
}

export function TocRail({ headings, shareUrl, shareTitle }: {
  headings: TocItem[];
  shareUrl?: string;
  shareTitle?: string;
}) {
  const [active, setActive] = useState(headings[0]?.id ?? "");
  useEffect(() => {
    if (!headings.length) return;
    const fn = () => {
      let cur = headings[0]?.id ?? "";
      for (const h of headings) {
        const node = document.getElementById(h.id);
        if (node && node.getBoundingClientRect().top < 180) cur = h.id;
      }
      setActive(cur);
    };
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, [headings]);

  if (!headings.length) return <div />;
  return (
    <aside className="toc-rail" aria-label="On this page">
      <div className="toc-title">On this page</div>
      {headings.map((h) => (
        <a
          key={h.id}
          href={`#${h.id}`}
          className={
            [h.level === 3 ? "lvl3" : "", active === h.id ? "active" : ""].join(" ").trim() || undefined
          }
          onClick={(e) => {
            e.preventDefault();
            const node = document.getElementById(h.id);
            if (node) {
              window.scrollTo({
                top: node.getBoundingClientRect().top + window.scrollY - 96,
                behavior: "smooth",
              });
            }
          }}
        >
          {h.text}
        </a>
      ))}
      {shareUrl && shareTitle && (
        <div className="rail-share">
          <ShareButtons url={shareUrl} title={shareTitle} compact />
        </div>
      )}
    </aside>
  );
}

function ShareButtons({ url, title, compact }: { url: string; title: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (permissions/insecure context): leave the
      // button as-is; the URL is still in the address bar.
    }
  };

  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
  const size = compact ? "bos-btn sm" : "bos-btn";

  return (
    <>
      <button type="button" className={size} onClick={copy} aria-live="polite">
        {copied ? "Copied" : "Copy link"}
      </button>
      <a className={size} href={intent} target="_blank" rel="noopener noreferrer">
        Share on X
      </a>
    </>
  );
}

export function ShareRow({ url, title }: { url: string; title: string }) {
  return (
    <div className="share-row">
      <span className="lbl">Share this guide</span>
      <ShareButtons url={url} title={title} />
    </div>
  );
}

/** Progressive enhancement: adds a copy button to every <pre> inside the
 *  article body. Works for both static JSX posts and sanitized markdown
 *  (dangerouslySetInnerHTML) without touching the content source. */
export function CodeCopy() {
  useEffect(() => {
    const pres = Array.from(
      document.querySelectorAll<HTMLPreElement>(".blog-os .article-body pre"),
    );
    const cleanups = pres.map((pre) => {
      if (pre.dataset.copyReady === "true") return () => {};
      pre.dataset.copyReady = "true";
      const code = pre.querySelector("code");
      const text = (code ?? pre).innerText;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", "Copy code to clipboard");
      let t: ReturnType<typeof setTimeout> | null = null;
      const onClick = () => {
        navigator.clipboard
          .writeText(text)
          .then(() => {
            btn.textContent = "Copied";
            btn.dataset.copied = "true";
            if (t) clearTimeout(t);
            t = setTimeout(() => {
              btn.textContent = "Copy";
              delete btn.dataset.copied;
            }, 2000);
          })
          .catch(() => {});
      };
      btn.addEventListener("click", onClick);
      pre.appendChild(btn);
      return () => {
        if (t) clearTimeout(t);
        btn.removeEventListener("click", onClick);
        btn.remove();
        delete pre.dataset.copyReady;
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, []);
  return null;
}

export function StickyCta({ label, href, hook }: { label: string; href: string; hook: string }) {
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
        <b>{hook}</b>
      </span>
      <Link href={href} className="bos-btn primary">
        {label}
      </Link>
    </div>
  );
}

