"use client";

import { useState } from "react";

// Newsletter opt-in (design: Blog OS newsletter band; spec 2.7). Posts to the
// real /api/leads endpoint with source "blog_newsletter". When rendered on an
// article page, articleSlug attributes the lead to that article. Success swaps
// the form for an ok badge. The Subscribe button carries the shimmer sweep:
// the one looping decorative effect on its surface, removed under
// prefers-reduced-motion.

export function NewsletterForm({ articleSlug }: { articleSlug?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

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
          ...(articleSlug ? { articleSlug } : {}),
        }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return <p className="ok-badge">You&apos;re in. Watch your inbox.</p>;
  }

  return (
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
          {state === "busy" ? "..." : "Subscribe"}
        </button>
      </div>
      {state === "error" && (
        <>
          <p
            className="mt-2 text-left text-sm font-medium"
            style={{ color: "var(--bos-bad)" }}
          >
            Subscription failed. Check the address and try again.
          </p>
          <span className="sr-only" role="alert">
            Subscription failed, try again
          </span>
        </>
      )}
    </form>
  );
}

