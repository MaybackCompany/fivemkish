"use client";

import { useState } from "react";

// Lead-magnet capture block (design: Blog OS .blk-magnet). Posts a real lead to
// /api/leads with source "lead_magnet"; articleSlug attributes it to this guide
// and leadMagnet labels which asset was offered. Success swaps the form for a
// confirmation. Field-for-field this mirrors NewsletterForm's request contract,
// just with a name field + the magnet label.

interface LeadMagnetFormProps {
  articleSlug: string;
  magnet: string;
  button: string;
}

export function LeadMagnetForm({ articleSlug, magnet, button }: LeadMagnetFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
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
          ...(name.trim() ? { name } : {}),
          source: "lead_magnet",
          leadMagnet: magnet,
          articleSlug,
          marketingConsent,
        }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <div className="mg-done">
        <div className="big" aria-hidden="true">
          ✓
        </div>
        <div className="h">Check your inbox</div>
        <div className="s">{email ? `On its way to ${email}.` : "It's on its way."}</div>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your name"
        aria-label="Your name"
        autoComplete="name"
      />
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@yourserver.gg"
        aria-label="Email address"
        aria-invalid={state === "error" || undefined}
        autoComplete="email"
      />
      <button type="submit" className="mg-btn" disabled={state === "busy"}>
        {state === "busy" ? "…" : button}
      </button>
      <label className="consent">
        <input
          type="checkbox"
          checked={marketingConsent}
          onChange={(event) => setMarketingConsent(event.target.checked)}
          aria-label="Receive occasional coaching emails"
        />
        <span>Also send occasional FiveMCoach guidance. Optional; unsubscribe anytime.</span>
      </label>
      {state === "error" && (
        <>
          <p className="consent" role="alert" style={{ opacity: 1 }}>
            Something went wrong. Check the address and try again.
          </p>
          <span className="sr-only">Submission failed, try again</span>
        </>
      )}
    </form>
  );
}
