"use client";

import { useId, useState } from "react";

// Newsletter opt-in (design: Blog OS newsletter band; spec 2.7). Posts to the
// real /api/leads endpoint with source "blog_newsletter". When rendered on an
// article page, articleSlug attributes the lead to that article. Success swaps
// the form for an ok badge. The Subscribe button carries the shimmer sweep:
// the one looping decorative effect on its surface, removed under
// prefers-reduced-motion.

export function NewsletterForm({ articleSlug }: { articleSlug?: string }) {
  const emailId = useId();
  const statusId = useId();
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
          marketingConsent: true,
          ...(articleSlug ? { articleSlug } : {}),
        }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <p className="ok-badge" role="status" aria-live="polite" aria-atomic="true">
        You&apos;re in. Watch your inbox.
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-[400px]"
      aria-busy={state === "busy"}
    >
      <label htmlFor={emailId} className="newsletter-form__label">
        Email address
      </label>
      <div className="flex gap-2">
        <input
          id={emailId}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@yourserver.gg"
          aria-invalid={state === "error" || undefined}
          aria-describedby={state === "error" ? statusId : undefined}
          className="bos-input"
        />
        <button type="submit" disabled={state === "busy"} className="btn-shimmer shrink-0">
          {state === "busy" ? "Subscribing..." : "Subscribe"}
        </button>
      </div>
      <p
        id={statusId}
        className={state === "error" ? "newsletter-form__status" : "sr-only"}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {state === "busy"
          ? "Subscribing..."
          : state === "error"
            ? "Subscription failed. Check the address and try again."
            : ""}
      </p>
    </form>
  );
}
