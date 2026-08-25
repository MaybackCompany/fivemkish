"use client";

// Blog OS — inline newsletter opt-in (Conversion). Client form posting a REAL
// lead to /api/leads (source "blog_newsletter"). Reuses the .newsletter-band
// shell + .beam ring + .bos-badge + .bos-input + .btn-shimmer from blog-os.css,
// mirroring the page-level newsletter band. Success swaps the form for the
// .ok-badge confirmation.
import { useState } from "react";
import type { NewsletterBlock as NewsletterBlockT } from "@/lib/blog-blocks/types";

type FormState = "idle" | "busy" | "done" | "error";

export default function NewsletterBlock({
  block,
  articleSlug,
}: {
  block: NewsletterBlockT;
  articleSlug?: string;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<FormState>("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (state === "busy") return;
    setState("busy");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          source: "blog_newsletter",
          marketingConsent: true,
          ...(articleSlug ? { articleSlug } : {}),
        }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="newsletter-band beam" style={{ padding: "36px 24px" }}>
      <span className="bos-badge">The Server Owner&apos;s Brief</span>
      <h2 style={{ fontSize: 23 }}>{block.title ?? "Want one useful FiveM decision in your inbox?"}</h2>
      <p className="pitch">
        {block.blurb ?? "One practical problem, one clearer decision, and one actionable next step. No filler."}
      </p>
      {state === "done" ? (
        <p className="ok-badge">You&apos;re in. Watch your inbox.</p>
      ) : (
        <form onSubmit={submit} className="mx-auto max-w-[400px]">
          <div className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourserver.gg"
              aria-label="Email address"
              aria-invalid={state === "error" || undefined}
              className="bos-input"
            />
            <button type="submit" disabled={state === "busy"} className="btn-shimmer shrink-0">
              {state === "busy" ? "…" : "Subscribe"}
            </button>
          </div>
          {state === "error" ? (
            <>
              <p className="mt-2 text-left text-sm font-medium" style={{ color: "var(--bos-bad)" }}>
                Subscription failed. Check the address and try again.
              </p>
              <span className="sr-only" role="alert">
                Subscription failed, try again
              </span>
            </>
          ) : null}
        </form>
      )}
    </div>
  );
}
