"use client";

import { useState } from "react";

// Lead-magnet email capture — posts to /api/leads with source "lead_magnet"
// and the magnet key, which triggers the lead-magnet delivery email.

export function LeadMagnetForm({ magnet, buttonLabel }: { magnet: string; buttonLabel: string }) {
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
        body: JSON.stringify({ email, source: "lead_magnet", leadMagnet: magnet }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <p
        className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
        style={{ background: "color-mix(in oklab, var(--success) 14%, transparent)", color: "var(--success)" }}
      >
        Sent. Check your inbox.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-[420px] gap-2">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@yourserver.gg"
        aria-label="Email address"
        className="h-[46px] w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <button
        type="submit"
        disabled={state === "busy"}
        className="h-[46px] shrink-0 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 disabled:opacity-60"
      >
        {state === "busy" ? "..." : buttonLabel}
      </button>
      {state === "error" && (
        <span role="alert" className="sr-only">
          Failed, try again
        </span>
      )}
    </form>
  );
}

